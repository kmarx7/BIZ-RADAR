import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { localDatabase } from "./local-env";

const sql = localDatabase();
try {
  const authSchema =
    await sql`select to_regclass('auth.users') is not null as ready`;
  if (!authSchema[0]?.ready)
    throw new Error("This is not the initialized local Supabase database.");
  await sql`create schema if not exists app_private`;
  await sql`revoke all on schema app_private from public`;
  await sql`create table if not exists app_private.schema_migrations(version text primary key, checksum text not null, applied_at timestamptz not null default now())`;
  for (const name of (await readdir("supabase/migrations"))
    .filter((x) => x.endsWith(".sql"))
    .sort()) {
    const source = await readFile(`supabase/migrations/${name}`, "utf8");
    const checksum = createHash("sha256").update(source).digest("hex");
    await sql.begin(async (transaction) => {
      await transaction`select pg_advisory_xact_lock(hashtext('biz-radar-wp101-migrations'))`;
      const old =
        await transaction`select checksum from app_private.schema_migrations where version=${name}`;
      if (old[0]) {
        if (old[0].checksum !== checksum)
          throw new Error(
            `Applied migration changed: ${name}; add a forward migration.`,
          );
        console.log(`UNCHANGED ${name}`);
        return;
      }
      await transaction.unsafe(source);
      await transaction`insert into app_private.schema_migrations(version,checksum) values(${name},${checksum})`;
      console.log(`APPLIED ${name}`);
    });
  }
} finally {
  await sql.end();
}
