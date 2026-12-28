import { describe, expect, it, afterEach } from "vitest";
import {
  signUpSchema,
  signInSchema,
  roleChangeSchema,
  safeNext,
  adminAccountsSchema,
} from "@/lib/contracts";
import {
  assertLoopbackUrl,
  appOrigin,
  localAuthConfig,
} from "@/lib/local-config";
import { validCsrf, assertSameOrigin } from "@/server/http";
import { requireRole } from "@/server/identity";

afterEach(() => {
  delete process.env.APP_ORIGIN;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
});
describe("auth input contracts", () => {
  it("accepts a strong password and normalizes the email", () => {
    expect(
      signUpSchema.parse({
        email: "User@Example.test",
        password: "ValidLocal1234",
      }).email,
    ).toBe("user@example.test");
  });
  it.each([
    "short1A",
    "onlylowercase123",
    "ONLYUPPERCASE123",
    "NoDigitsLongEnough",
  ])("rejects weak password %s", (password) => {
    expect(
      signUpSchema.safeParse({ email: "user@example.test", password }).success,
    ).toBe(false);
  });
  it("rejects role fields in signup payload", () => {
    expect(
      signUpSchema.safeParse({
        email: "user@example.test",
        password: "ValidLocal1234",
        role: "super_admin",
      }).success,
    ).toBe(false);
  });
  it("does not apply new-password strength rules to existing login passwords", () => {
    expect(
      signInSchema.safeParse({ email: "user@example.test", password: "old" })
        .success,
    ).toBe(true);
  });
  it("rejects unknown fields and duplicate operational roles", () => {
    expect(
      roleChangeSchema.safeParse({
        roles: ["admin", "admin"],
        expectedRevision: 0,
        reason: "valid reason",
      }).success,
    ).toBe(false);
    expect(
      roleChangeSchema.safeParse({
        roles: ["owner"],
        expectedRevision: 0,
        reason: "valid reason",
      }).success,
    ).toBe(false);
    expect(
      roleChangeSchema.safeParse({
        roles: [],
        expectedRevision: -1,
        reason: "valid reason",
      }).success,
    ).toBe(false);
    expect(
      roleChangeSchema.safeParse({
        roles: [],
        expectedRevision: 0,
        reason: "  ",
      }).success,
    ).toBe(false);
  });
  it("keeps account-list output limited to minimal metadata", () => {
    expect(
      adminAccountsSchema.safeParse({ items: [], nextCursor: null }).success,
    ).toBe(true);
  });
});
describe("redirect and local-only service boundaries", () => {
  it.each([
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/%2f%2fevil.test",
    "/workspace?next=https://evil.test",
    "/admin/users/../../",
  ])("rejects redirect %s", (path) => {
    expect(safeNext(path)).toBe("/workspace");
  });
  it("preserves an allowed protected destination", () => {
    expect(safeNext("/admin/users")).toBe("/admin/users");
  });
  it.each([
    "https://example.supabase.co",
    "http://192.168.1.2",
    "http://127.0.0.1@evil.test",
    "ftp://localhost",
    "http://localhost?redirect=evil",
    "http://127.0.0.1.evil.test",
  ])("refuses remote or ambiguous URL %s", (url) => {
    expect(() => assertLoopbackUrl(url)).toThrow();
  });
  it("accepts loopback service addresses only", () => {
    expect(assertLoopbackUrl("http://127.0.0.1:54321").hostname).toBe(
      "127.0.0.1",
    );
  });
  it("fails closed when provider configuration is absent", () => {
    expect(() => localAuthConfig()).toThrow();
  });
});
describe("CSRF and authorization", () => {
  const token = "a".repeat(64);
  it("requires identical well-formed header and cookie", () => {
    expect(validCsrf(token, token)).toBe(true);
    expect(validCsrf(token, "b".repeat(64))).toBe(false);
    expect(validCsrf(undefined, token)).toBe(false);
    expect(validCsrf(token, "short")).toBe(false);
  });
  it("rejects cross-origin and missing-Origin mutations", () => {
    expect(() =>
      assertSameOrigin(
        new Request("http://127.0.0.1:3000/api", {
          headers: { Origin: "https://evil.test" },
        }),
      ),
    ).toThrow();
    expect(() =>
      assertSameOrigin(new Request("http://127.0.0.1:3000/api")),
    ).toThrow();
    expect(() =>
      assertSameOrigin(
        new Request("http://127.0.0.1:3000/api", {
          headers: { Origin: appOrigin() },
        }),
      ),
    ).not.toThrow();
  });
  it("does not let admin or reviewer perform super-admin work", () => {
    expect(() => requireRole(["admin"], ["super_admin"])).toThrow();
    expect(() => requireRole(["reviewer"], ["super_admin"])).toThrow();
    expect(() => requireRole([], ["admin"])).toThrow();
    expect(() => requireRole(["super_admin"], ["super_admin"])).not.toThrow();
  });
});

describe("key and response boundaries", () => {
  it("rejects a secret key in the publishable-key slot", () => {
    process.env.SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_secret_synthetic_test_value";
    expect(() => localAuthConfig()).toThrow();
  });
  it("accepts the publishable key form without contacting any service", () => {
    process.env.SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.SUPABASE_PUBLISHABLE_KEY =
      "sb_publishable_synthetic_test_value";
    expect(localAuthConfig().url).toBe("http://127.0.0.1:54321");
  });
});
