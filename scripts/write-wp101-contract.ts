import { toJSONSchema, z } from "zod";
import { writeFile } from "node:fs/promises";
import {
  signUpSchema,
  signInSchema,
  forgotSchema,
  resetSchema,
  emptySchema,
  roleChangeSchema,
  roleSnapshotSchema,
  adminAccountsSchema,
} from "../src/lib/contracts";

const schemas: Record<string, unknown> = {};
for (const [name, schema] of Object.entries({
  SignUp: signUpSchema,
  SignIn: signInSchema,
  Forgot: forgotSchema,
  Reset: resetSchema,
  Empty: emptySchema,
  RoleChange: roleChangeSchema,
  RoleSnapshot: roleSnapshotSchema,
  AccountList: adminAccountsSchema,
}))
  schemas[name] = toJSONSchema(schema, { io: "input" });
schemas.Error = {
  type: "object",
  required: ["error"],
  additionalProperties: false,
  properties: {
    error: {
      type: "object",
      required: ["code", "message", "requestId"],
      additionalProperties: false,
      properties: {
        code: { type: "string" },
        message: { type: "string" },
        requestId: { type: "string", format: "uuid" },
      },
    },
  },
};
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const envelope = (data: unknown) => ({
  type: "object",
  required: ["data", "meta"],
  additionalProperties: false,
  properties: {
    data,
    meta: {
      type: "object",
      required: ["requestId"],
      additionalProperties: false,
      properties: { requestId: { type: "string", format: "uuid" } },
    },
  },
});
const message = {
  type: "object",
  required: ["message"],
  additionalProperties: false,
  properties: { message: { type: "string" } },
};
const redirect = {
  type: "object",
  required: ["redirectTo"],
  additionalProperties: false,
  properties: {
    redirectTo: {
      type: "string",
      enum: [
        "/workspace",
        "/admin",
        "/admin/users",
        "/login?message=password_updated",
      ],
    },
    message: { type: "string" },
  },
};
const paths: Record<string, Record<string, unknown>> = {};
function operation(
  path: string,
  method: string,
  code: number,
  data: unknown,
  request?: string,
  authenticated = false,
  csrf = false,
) {
  const responses: Record<string, unknown> = {
    [code]:
      code === 204
        ? { description: "No content" }
        : {
            description: "Success",
            content: { "application/json": { schema: envelope(data) } },
          },
  };
  for (const status of [400, 401, 403, 404, 405, 409, 413, 429, 500, 503])
    responses[status] = {
      description: "Structured application error",
      content: { "application/json": { schema: ref("Error") } },
    };
  const parameters: unknown[] = [];
  if (path.includes("{id}"))
    parameters.push({
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
    });
  if (method === "patch")
    parameters.push({
      name: "If-Match",
      in: "header",
      required: true,
      schema: { type: "string", pattern: '^"[0-9]+"$' },
    });
  if (path === "/api/v1/admin/users")
    parameters.push(
      {
        name: "limit",
        in: "query",
        schema: { type: "integer", minimum: 1, maximum: 50, default: 25 },
      },
      {
        name: "cursor",
        in: "query",
        schema: { type: "string", format: "uuid" },
      },
    );
  const security: Record<string, never[]> = {};
  if (authenticated) security.session = [];
  if (csrf) security.csrf = [];
  paths[path] ??= {};
  paths[path][method] = {
    operationId: method + path.replace(/[^a-zA-Z0-9]/g, "_"),
    "x-work-package": "WP-101",
    "x-status": "implemented-runtime-verification-pending",
    parameters,
    security: Object.keys(security).length ? [security] : [],
    responses,
    ...(request
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: ref(request) } },
          },
        }
      : {}),
  };
}
operation("/api/v1/auth/csrf", "get", 200, {
  type: "object",
  required: ["token"],
  additionalProperties: false,
  properties: { token: { type: "string", pattern: "^[a-f0-9]{64}$" } },
});
operation("/api/v1/auth/sign-up", "post", 202, message, "SignUp", false, true);
operation("/api/v1/auth/sign-in", "post", 200, redirect, "SignIn", false, true);
operation(
  "/api/v1/auth/forgot-password",
  "post",
  202,
  message,
  "Forgot",
  false,
  true,
);
operation(
  "/api/v1/auth/reset-password",
  "post",
  200,
  redirect,
  "Reset",
  true,
  true,
);
operation("/api/v1/auth/sign-out", "post", 204, null, "Empty", false, true);
operation(
  "/api/v1/me",
  "get",
  200,
  {
    type: "object",
    required: ["userId", "email", "emailConfirmed", "roles", "profile"],
    properties: {
      userId: { type: "string", format: "uuid" },
      email: { type: "string", format: "email" },
      emailConfirmed: { const: true },
      roles: {
        type: "array",
        items: { enum: ["reviewer", "admin", "super_admin"] },
      },
      profile: toJSONSchema(
        z.object({
          id: z.uuid(),
          display_name: z.string().nullable(),
          locale: z.enum(["ko", "en"]),
          timezone: z.literal("Asia/Seoul"),
          row_version: z.number().int().positive(),
        }),
      ),
    },
    additionalProperties: false,
  },
  undefined,
  true,
);
operation(
  "/api/v1/admin/users",
  "get",
  200,
  ref("AccountList"),
  undefined,
  true,
);
operation(
  "/api/v1/admin/users/{id}/roles",
  "get",
  200,
  ref("RoleSnapshot"),
  undefined,
  true,
);
operation(
  "/api/v1/admin/users/{id}/roles",
  "patch",
  200,
  ref("RoleSnapshot"),
  "RoleChange",
  true,
  true,
);
for (const name of ["callback", "confirm"]) {
  paths[`/auth/${name}`] = {
    get: {
      operationId: `auth_${name}`,
      "x-work-package": "WP-101",
      description:
        name === "callback"
          ? "PKCE exchange; recovery determined by the SDK PASSWORD_RECOVERY event"
          : "One-time token hash verification for optional custom email templates",
      parameters:
        name === "callback"
          ? [
              {
                name: "code",
                in: "query",
                required: true,
                schema: { type: "string", maxLength: 2048 },
              },
            ]
          : [
              {
                name: "token_hash",
                in: "query",
                required: true,
                schema: { type: "string", maxLength: 1024 },
              },
              {
                name: "type",
                in: "query",
                required: true,
                schema: { enum: ["signup", "recovery"] },
              },
            ],
      responses: {
        "303": {
          description:
            "Clean internal redirect; no token retained in destination",
          headers: { Location: { schema: { type: "string" } } },
        },
      },
    },
  };
}
await writeFile(
  "planning/wp101.openapi.json",
  JSON.stringify(
    {
      openapi: "3.1.0",
      info: {
        title: "BIZ RADAR WP-101 local Auth and role contracts",
        version: "0.1.0",
        description:
          "Implemented application boundary. Real local provider/RLS verification remains pending until runtime approval. No official source-data API or remote service enabled.",
      },
      servers: [{ url: "/" }],
      paths,
      components: {
        schemas,
        securitySchemes: {
          session: {
            type: "apiKey",
            in: "cookie",
            name: "br-auth",
            description:
              "Server-only Supabase SSR cookie prefix; SDK may split into numbered chunks. Not a client-supplied role.",
          },
          csrf: {
            type: "apiKey",
            in: "header",
            name: "X-CSRF-Token",
            description:
              "Must match the HttpOnly br-csrf cookie and the configured Origin.",
          },
        },
      },
    },
    null,
    2,
  ) + "\n",
);
console.log(
  "Wrote 12 implemented WP-101 operation contracts; runtime verification remains explicitly pending.",
);
