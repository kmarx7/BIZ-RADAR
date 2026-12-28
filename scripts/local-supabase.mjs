import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { parse } from "dotenv";

const command = process.argv[2];
if (!["start", "stop", "status"].includes(command))
  throw new Error("Only local start/stop/status are supported.");
const approval = JSON.parse(
  await readFile("planning/wp101_environment.json", "utf8"),
);
if (!approval.approved)
  throw new Error(
    "Local runtime approval is pending; no service has been started.",
  );
const native = approval.runtime === "native";
const configPath = "supabase/config.jsonc";
const config = JSON.parse(
  (await readFile(configPath, "utf8")).replace(/^\s*\/\/.*$/gm, ""),
);
if (native && !config.experimental?.stack) {
  config.experimental = { ...config.experimental, stack: true };
  await writeFile(configPath, JSON.stringify(config, null, 2) + "\n");
}
await mkdir(".cache/supabase", { recursive: true });
const env = {
  ...process.env,
  SUPABASE_HOME: resolve(".cache/supabase"),
  SUPABASE_TELEMETRY_DISABLED: "1",
};
const args = ["node_modules/supabase/dist/supabase.js", command];
if (command === "start")
  args.push("--runtime", native ? "native" : "docker", "--eager");
args.push("--output-format", "json");
async function execute(args) {
  return new Promise((accept, reject) => {
    const child = spawn(process.execPath, args, {
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    child.stdout.on("data", (part) => {
      stdout += part;
    });
    // CLI connection summaries contain keys. Never forward CLI output or save
    // it in QA logs; only parsed, allow-listed state is printed below.
    child.stderr.on("data", () => undefined);
    child.on("error", () =>
      reject(new Error("Unable to execute the local Supabase CLI.")),
    );
    child.on("close", (code) =>
      code === 0
        ? accept(stdout)
        : reject(
            new Error(
              `Local Supabase ${command} failed (exit ${code}); no keys are included in this message.`,
            ),
          ),
    );
  });
}
const output = await execute(args);
if (command === "stop") {
  console.log("Stopped the project's local stack; database data preserved.");
  process.exit(0);
}
let status;
try {
  status = JSON.parse(output);
} catch {
  throw new Error(
    "Unrecognized CLI JSON response. No credentials were printed.",
  );
}
const values = status.env || status.data?.env;
if (command === "start") {
  if (!values)
    throw new Error(
      "CLI environment values are missing; local configuration was not written.",
    );
  const url = values.API_URL;
  const db = values.DB_URL;
  const publicKey = values.PUBLISHABLE_KEY || values.ANON_KEY;
  const serverKey = values.SERVICE_ROLE_KEY || values.SECRET_KEY;
  if (
    !url ||
    !db ||
    !publicKey ||
    !serverKey ||
    new URL(url).hostname !== "127.0.0.1" ||
    !["127.0.0.1", "localhost"].includes(new URL(db).hostname)
  )
    throw new Error("Local-only endpoint check failed.");
  let previous = {};
  try {
    previous = parse(await readFile(".env.local", "utf8"));
  } catch {
    /* New local environment. */
  }
  const updated = {
    ...previous,
    APP_ORIGIN: "http://127.0.0.1:3000",
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: publicKey,
    SUPABASE_SERVICE_ROLE_KEY: serverKey,
    LOCAL_DATABASE_URL: db,
    AUTH_RECOVERY_SECRET:
      previous.AUTH_RECOVERY_SECRET || randomBytes(32).toString("hex"),
    LOCAL_MAIL_URL:
      values.MAILPIT_URL || values.INBUCKET_URL || "http://127.0.0.1:54324",
  };
  for (const [key, value] of Object.entries(updated)) {
    if (
      !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) ||
      typeof value !== "string" ||
      /[\r\n"\\]/.test(value)
    )
      throw new Error(
        "Unsupported environment value; existing configuration was preserved.",
      );
  }
  const lines = Object.entries(updated).map(
    ([key, value]) => `${key}="${value}"`,
  );
  await writeFile(".env.local", lines.join("\n") + "\n", { mode: 0o600 });
  console.log(
    "Local stack ready. Connection values saved only to ignored .env.local; use db:migrate then db:fixtures.",
  );
} else {
  console.log(
    JSON.stringify({
      runtime: status.runtime || status.data?.runtime || approval.runtime,
      state: status.state || status.status || "available",
      credentialsPrinted: false,
    }),
  );
}
