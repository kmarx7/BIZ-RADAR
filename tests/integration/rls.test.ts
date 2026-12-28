import { beforeAll, describe, expect, it, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import {
  fixtures,
  localAnonymousClient,
  signedIn,
} from "../helpers/local-auth";
import { localDatabase } from "../../scripts/local-env";

describe("real local Auth + PostgreSQL RLS (no service-role client)", () => {
  let a: Awaited<ReturnType<typeof signedIn>>;
  let b: Awaited<ReturnType<typeof signedIn>>;
  let admin: Awaited<ReturnType<typeof signedIn>>;
  let reviewer: Awaited<ReturnType<typeof signedIn>>;
  let superAdmin: Awaited<ReturnType<typeof signedIn>>;
  beforeAll(async () => {
    fixtures();
    [a, b, admin, reviewer, superAdmin] = await Promise.all([
      signedIn("user-a"),
      signedIn("user-b"),
      signedIn("admin"),
      signedIn("reviewer"),
      signedIn("super-admin"),
    ]);
  });
  afterAll(async () => {
    for (const entry of [a, b, admin, reviewer, superAdmin])
      if (entry) await entry.client.auth.signOut();
  });
  it("anonymous callers cannot query profiles", async () => {
    const result = await localAnonymousClient().from("profiles").select("id");
    expect(!!result.error).toBe(true);
  });
  it("A can read itself, cannot see B, and signup metadata cannot grant super-admin", async () => {
    const mine = await a.client
      .from("profiles")
      .select("id")
      .eq("id", a.fixture.id);
    expect(mine.error).toBeNull();
    expect(mine.data?.map((x) => x.id)).toEqual([a.fixture.id]);
    const other = await a.client
      .from("profiles")
      .select("id")
      .eq("id", b.fixture.id);
    expect(other.error).toBeNull();
    expect(other.data?.length).toBe(0);
    const roles = await a.client.from("user_roles").select("role");
    expect(roles.error).toBeNull();
    expect(roles.data?.length).toBe(0);
  });
  it("admin and super-admin cannot select another private profile", async () => {
    for (const entry of [admin, superAdmin]) {
      const result = await entry.client
        .from("profiles")
        .select("id,display_name")
        .eq("id", b.fixture.id);
      expect(result.error).toBeNull();
      expect(result.data?.length).toBe(0);
    }
  });
  it("A cannot update B or grant a role to itself", async () => {
    const changed = await a.client
      .from("profiles")
      .update({ display_name: "Synthetic attempt" })
      .eq("id", b.fixture.id)
      .select("id");
    expect(changed.error).toBeNull();
    expect(changed.data?.length).toBe(0);
    const grant = await a.client
      .from("user_roles")
      .insert({ user_id: a.fixture.id, role: "super_admin" });
    expect(!!grant.error).toBe(true);
    const revision = await a.client
      .from("profiles")
      .update({ access_revision: 999 })
      .eq("id", a.fixture.id);
    expect(!!revision.error).toBe(true);
  });
  it("reviewer/admin/user cannot call role-management RPC", async () => {
    for (const entry of [a, reviewer, admin]) {
      const result = await entry.client.rpc("admin_get_roles", {
        target_user_id: b.fixture.id,
      });
      expect(result.error?.code).toBe("42501");
    }
  });
  it("super-admin lists only allow-listed metadata and cursor pages do not overlap", async () => {
    const first = await superAdmin.client.rpc("admin_list_accounts", {
      page_limit: 1,
    });
    expect(first.error).toBeNull();
    const page = first.data as {
      items: Array<Record<string, unknown>>;
      nextCursor: string | null;
    };
    expect(page.items.length).toBe(1);
    expect(page.nextCursor).not.toBeNull();
    expect(Object.keys(page.items[0] || {}).sort()).toEqual(
      ["createdAt", "emailConfirmed", "revision", "roles", "userId"].sort(),
    );
    const next = await superAdmin.client.rpc("admin_list_accounts", {
      page_limit: 1,
      after_id: page.nextCursor,
    });
    expect(next.error).toBeNull();
    const second = next.data as { items: Array<Record<string, unknown>> };
    expect(second.items[0]?.userId).not.toBe(page.items[0]?.userId);
  });
  it("role change, audit append, stale rejection, and self-change prevention are atomic", async () => {
    const current = await superAdmin.client.rpc("admin_get_roles", {
      target_user_id: b.fixture.id,
    });
    expect(current.error).toBeNull();
    const before = current.data as { revision: number; roles: string[] };
    const requestId = randomUUID();
    const change = {
      target_user_id: b.fixture.id,
      new_roles: ["reviewer"],
      expected_revision: before.revision,
      change_reason: "Synthetic integration test grant",
      change_request_id: requestId,
    };
    const grant = await superAdmin.client.rpc("admin_set_roles", change);
    expect(grant.error).toBeNull();
    const granted = grant.data as { revision: number; roles: string[] };
    expect(granted.revision).toBe(before.revision + 1);
    expect(granted.roles).toEqual(["reviewer"]);
    const stale = await superAdmin.client.rpc("admin_set_roles", change);
    expect(stale.error?.code).toBe("40001");
    const audit = await superAdmin.client
      .from("audit_logs")
      .select("id,request_id")
      .eq("request_id", requestId);
    expect(audit.error).toBeNull();
    expect(audit.data?.length).toBe(1);
    const editAudit = await superAdmin.client
      .from("audit_logs")
      .update({ reason: "Modified audit attempt" })
      .eq("request_id", requestId);
    expect(!!editAudit.error).toBe(true);
    const self = await superAdmin.client.rpc("admin_set_roles", {
      ...change,
      target_user_id: superAdmin.fixture.id,
    });
    expect(self.error?.code).toBe("42501");
    const restore = await superAdmin.client.rpc("admin_set_roles", {
      ...change,
      new_roles: before.roles,
      expected_revision: granted.revision,
      change_reason: "Synthetic integration test restore",
      change_request_id: randomUUID(),
    });
    expect(restore.error).toBeNull();
  });
  it("ordinary caller cannot read audit metadata", async () => {
    const result = await a.client.from("audit_logs").select("id");
    expect(result.error).toBeNull();
    expect(result.data?.length).toBe(0);
  });
});

describe("migration and privilege configuration on the dedicated local DB", () => {
  it("has RLS enabled, rejects raw audit mutation, and exposes no operational grant to anon", async () => {
    const sql = localDatabase();
    try {
      const tables =
        await sql`select relname,relrowsecurity from pg_class join pg_namespace on pg_namespace.oid=relnamespace where nspname='public' and relname in('profiles','user_roles','audit_logs')`;
      expect(tables.length).toBe(3);
      expect(tables.every((r) => r.relrowsecurity)).toBe(true);
      const privilege =
        await sql`select has_table_privilege('anon','public.user_roles','INSERT') as anon_write, has_table_privilege('authenticated','public.user_roles','INSERT') as user_write, has_function_privilege('anon','public.admin_get_roles(uuid)','EXECUTE') as anon_rpc`;
      expect(privilege[0]?.anon_write).toBe(false);
      expect(privilege[0]?.user_write).toBe(false);
      expect(privilege[0]?.anon_rpc).toBe(false);
      const logs = await sql`select id from public.audit_logs limit 1`;
      expect(logs.length).toBeGreaterThan(0);
      let rejected = false;
      try {
        await sql.begin(async (tx) => {
          await tx`update public.audit_logs set reason='Tamper test rejected' where id=${logs[0]?.id}`;
          throw new Error("Unexpected writable audit");
        });
      } catch (error) {
        rejected =
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "42501";
      }
      expect(rejected).toBe(true);
    } finally {
      await sql.end();
    }
  });
});
