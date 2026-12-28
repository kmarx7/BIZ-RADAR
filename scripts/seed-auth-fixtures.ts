import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { localAdmin, localDatabase } from "./local-env";

const labels = [
  "user-a",
  "user-b",
  "reviewer",
  "admin",
  "super-admin",
] as const;
type Fixture = { id: string; email: string; password: string };
type Fixtures = Record<string, Fixture>;
let saved: Fixtures = {};
try {
  saved = JSON.parse(await readFile(".cache/auth-fixtures.json", "utf8"));
} catch {
  /* First explicit fixture setup. */
}
const admin = localAdmin();
const sql = localDatabase();
try {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error("Cannot reach local Auth for synthetic fixtures.");
  for (const label of labels) {
    const email = `wp101-${label}@fixtures.biz-radar.test`;
    const password =
      saved[label]?.password || `Local1-${randomBytes(18).toString("hex")}`;
    const found = data.users.find((u) => u.email === email);
    if (found && found.app_metadata.fixture !== "wp101")
      throw new Error("Fixture email overlaps a non-fixture account.");
    const result = found
      ? await admin.auth.admin.updateUserById(found.id, {
          password,
          email_confirm: true,
        })
      : await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          app_metadata: { fixture: "wp101" },
          user_metadata: { role: "super_admin" },
        });
    // Untrusted user_metadata deliberately claims an elevated role to verify
    // that the profile trigger and RLS never use it as authorization.
    if (result.error || !result.data.user)
      throw new Error(`Failed to create local synthetic fixture ${label}`);
    const id = result.data.user.id;
    saved[label] = { id, email, password };
    await sql.begin(async (tx) => {
      await tx`delete from public.user_roles where user_id=${id}`;
      const role =
        label === "super-admin"
          ? "super_admin"
          : label === "admin" || label === "reviewer"
            ? label
            : null;
      if (role)
        await tx`insert into public.user_roles(user_id,role) values(${id},${role}::public.app_role)`;
    });
  }
  await mkdir(".cache", { recursive: true });
  await writeFile(
    ".cache/auth-fixtures.json",
    JSON.stringify(saved, null, 2) + "\n",
    { mode: 0o600 },
  );
  console.log(
    "Prepared 5 synthetic local accounts. Credentials stay in ignored .cache/auth-fixtures.json.",
  );
} finally {
  await sql.end();
}
