-- WP-101 only. No official program/announcement rows or real personal data.
create schema if not exists app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;

create type public.app_role as enum ('reviewer', 'admin', 'super_admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 120),
  locale text not null default 'ko' check (locale in ('ko','en')),
  timezone text not null default 'Asia/Seoul' check (timezone = 'Asia/Seoul'),
  row_version integer not null default 1 check (row_version > 0),
  access_revision integer not null default 0 check (access_revision >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  unique(user_id, role)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid not null,
  reason text not null check (char_length(reason) between 5 and 500),
  request_id uuid not null,
  details jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
create index audit_logs_entity_time on public.audit_logs(entity_id, occurred_at desc);

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.audit_logs enable row level security;
revoke all on public.profiles, public.user_roles, public.audit_logs from anon, authenticated;
grant select on public.profiles, public.user_roles, public.audit_logs to authenticated;
grant update(display_name, locale, timezone) on public.profiles to authenticated;

create function app_private.has_role(required_role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.user_roles where user_id = auth.uid() and role = required_role)
$$;
revoke all on function app_private.has_role(public.app_role) from public, anon;
grant execute on function app_private.has_role(public.app_role) to authenticated;

create policy profiles_self_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_self_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy roles_self_or_super_read on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select app_private.has_role('super_admin')));
create policy audit_super_read on public.audit_logs for select to authenticated using ((select app_private.has_role('super_admin')));

create function app_private.create_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Never copy untrusted signup metadata into operational roles.
  insert into public.profiles(id) values(new.id);
  return new;
end
$$;
revoke all on function app_private.create_profile() from public, anon, authenticated;
create trigger create_application_profile after insert on auth.users for each row execute function app_private.create_profile();

create function app_private.bump_profile_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.row_version := old.row_version + 1;
  new.updated_at := now();
  return new;
end
$$;
revoke all on function app_private.bump_profile_version() from public, anon, authenticated;
create trigger profile_version_before_update before update on public.profiles for each row execute function app_private.bump_profile_version();

create function app_private.audit_append_only()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'AUDIT_APPEND_ONLY' using errcode = '42501';
end
$$;
revoke all on function app_private.audit_append_only() from public, anon, authenticated;
create trigger audit_immutable before update or delete on public.audit_logs for each row execute function app_private.audit_append_only();

create function public.admin_get_roles(target_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if not app_private.has_role('super_admin') then raise exception 'ROLE_FORBIDDEN' using errcode='42501'; end if;
  select jsonb_build_object('userId', p.id, 'revision', p.access_revision,
    'roles', coalesce((select jsonb_agg(r.role order by r.role) from public.user_roles r where r.user_id=p.id),'[]'::jsonb))
  into result from public.profiles p where p.id=target_user_id;
  if result is null then raise exception 'NOT_FOUND' using errcode='P0002'; end if;
  return result;
end
$$;

create function public.admin_list_accounts(after_id uuid default null, page_limit integer default 25)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not app_private.has_role('super_admin') then raise exception 'ROLE_FORBIDDEN' using errcode='42501'; end if;
  if page_limit < 1 or page_limit > 50 then raise exception 'INVALID_LIMIT' using errcode='22023'; end if;
  with page as (
    select u.id, u.created_at, u.email_confirmed_at is not null as email_confirmed, p.access_revision
    from auth.users u join public.profiles p on p.id=u.id
    where after_id is null or u.id>after_id order by u.id limit page_limit+1
  ), visible as (select * from page order by id limit page_limit)
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object('userId',v.id,'createdAt',v.created_at,
      'emailConfirmed',v.email_confirmed,'revision',v.access_revision,
      'roles',coalesce((select jsonb_agg(r.role order by r.role) from public.user_roles r where r.user_id=v.id),'[]'::jsonb)) order by v.id) from visible v),'[]'::jsonb),
    'nextCursor',case when (select count(*) from page)>page_limit then (select id from visible order by id desc limit 1) else null end
  ) into result;
  return result;
end
$$;

create function public.admin_set_roles(target_user_id uuid, new_roles public.app_role[], expected_revision integer, change_reason text, change_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); before_roles jsonb; current_revision integer;
begin
  if actor is null or actor=target_user_id then raise exception 'ROLE_FORBIDDEN' using errcode='42501'; end if;
  -- Lock actor and target in a consistent order. A concurrent revocation of the
  -- actor serializes with this operation before the authoritative role check.
  perform id from public.profiles where id in(actor,target_user_id) order by id for update;
  if not exists(select 1 from public.user_roles where user_id=actor and role='super_admin') then raise exception 'ROLE_FORBIDDEN' using errcode='42501'; end if;
  if expected_revision is null or expected_revision < 0 or expected_revision >= 2147483647
     or new_roles is null or cardinality(new_roles)>3 or array_position(new_roles,null) is not null
     or cardinality(new_roles) <> (select count(distinct r) from unnest(new_roles) r)
     or change_reason is null or char_length(btrim(change_reason)) not between 5 and 500
     or change_request_id is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  select access_revision into current_revision from public.profiles where id=target_user_id;
  if current_revision is null then raise exception 'NOT_FOUND' using errcode='P0002'; end if;
  if current_revision<>expected_revision then raise exception 'VERSION_CONFLICT' using errcode='40001'; end if;
  select coalesce(jsonb_agg(role order by role),'[]'::jsonb) into before_roles from public.user_roles where user_id=target_user_id;
  delete from public.user_roles where user_id=target_user_id;
  insert into public.user_roles(user_id,role,granted_by) select target_user_id,r,actor from unnest(new_roles) r;
  update public.profiles set access_revision=access_revision+1 where id=target_user_id;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,reason,request_id,details)
  values(actor,'roles.changed','user',target_user_id,btrim(change_reason),change_request_id,
    jsonb_build_object('beforeRoles',before_roles,'afterRoles',to_jsonb(new_roles),'revision',current_revision+1));
  return public.admin_get_roles(target_user_id);
end
$$;

revoke all on function public.admin_get_roles(uuid), public.admin_list_accounts(uuid,integer), public.admin_set_roles(uuid,public.app_role[],integer,text,uuid) from public, anon;
grant execute on function public.admin_get_roles(uuid), public.admin_list_accounts(uuid,integer), public.admin_set_roles(uuid,public.app_role[],integer,text,uuid) to authenticated;

comment on table public.profiles is 'WP-101 minimal account profile; admin roles do not grant personal-profile access.';
comment on table public.user_roles is 'Operational roles only; signup metadata never grants roles.';
comment on table public.audit_logs is 'Append-only operational metadata; no passwords, tokens, emails, or personal documents.';
