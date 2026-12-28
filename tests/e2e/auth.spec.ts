import { test, expect, type Page } from "@playwright/test";
import { fixtures } from "../helpers/local-auth";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { assertLoopbackUrl } from "../../src/lib/local-config";

async function login(page: Page, label: string) {
  const account = fixtures()[label];
  if (!account) throw new Error("NOT_RUN: synthetic Auth fixture missing.");
  await page.goto("/login");
  await page.getByLabel("이메일", { exact: true }).fill(account.email);
  await page.getByLabel("비밀번호", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace$/);
}
async function csrf(page: Page) {
  return (await (await page.request.get("/api/v1/auth/csrf")).json()).data
    .token as string;
}

async function mailboxLink(email: string, excludeId?: string) {
  const base = process.env.LOCAL_MAIL_URL || "http://127.0.0.1:54324";
  assertLoopbackUrl(base);
  let found: { id: string; href: string } | undefined;
  await expect
    .poll(
      async () => {
        const response = await fetch(`${base}/api/v1/messages`);
        if (!response.ok) return false;
        const data = await response.json();
        const message = (data.messages || data.Messages || []).find(
          (entry: { ID: string; To: Array<{ Address: string }> }) =>
            entry.ID !== excludeId &&
            entry.To?.some((recipient) => recipient.Address === email),
        );
        if (!message) return false;
        const full = await (
          await fetch(`${base}/api/v1/message/${message.ID}`)
        ).json();
        const html = String(full.HTML || full.Text || "");
        const hrefs = [...html.matchAll(/href=["']([^"']+)["']/g)].map((m) =>
          m[1]?.replaceAll("&amp;", "&"),
        );
        const href = hrefs.find(
          (value) =>
            value &&
            /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(value) &&
            (value.includes("/auth/v1/verify") ||
              value.includes("/auth/confirm")),
        );
        if (!href) return false;
        found = { id: message.ID, href };
        return true;
      },
      {
        timeout: 20000,
        message: "Wait for a synthetic local email without logging its token",
      },
    )
    .toBe(true);
  if (!found) throw new Error("No local verification link.");
  const url = new URL(found.href);
  if (
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.protocol !== "http:"
  )
    throw new Error("External verification link refused.");
  return found;
}

test.describe("Real local Auth", () => {
  test.skip(
    !existsSync(".env.local") || !existsSync(".cache/auth-fixtures.json"),
    "NOT_RUN: approved local Auth runtime and synthetic fixtures are not ready.",
  );
  test.beforeAll(() => {
    fixtures();
  });
  test("login/logout, protected API, regular-user admin denial, and recovery guard", async ({
    page,
  }) => {
    await login(page, "user-a");
    const me = await page.request.get("/api/v1/me");
    expect(me.status()).toBe(200);
    expect((await me.json()).data.userId).toBe(fixtures()["user-a"]?.id);
    const adminPage = await page.goto("/admin");
    expect(adminPage?.status()).toBe(403);
    await expect(
      page.getByRole("heading", { name: "접근 권한이 필요합니다." }),
    ).toBeVisible();
    const adminApi = await page.request.get("/api/v1/admin/users");
    expect(adminApi.status()).toBe(403);
    const reset = await page.request.post("/api/v1/auth/reset-password", {
      headers: {
        Origin: "http://127.0.0.1:3000",
        "X-CSRF-Token": await csrf(page),
      },
      data: { password: "UnauthorizedReset123" },
    });
    expect(reset.status()).toBe(403);
    const tamper = await page.request.patch(
      `/api/v1/admin/users/${fixtures()["user-b"]?.id}/roles`,
      {
        headers: {
          Origin: "http://127.0.0.1:3000",
          "X-CSRF-Token": await csrf(page),
          "If-Match": '"0"',
        },
        data: {
          roles: ["super_admin"],
          expectedRevision: 0,
          reason: "Synthetic unauthorized attempt",
        },
      },
    );
    expect(tamper.status()).toBe(403);
    await page.goto("/workspace");
    await page.getByRole("button", { name: "로그아웃", exact: true }).click();
    await expect(page).toHaveURL(/\/login\?message=signed_out$/);
    expect((await page.request.get("/api/v1/me")).status()).toBe(401);
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/login\?next=/);
  });
  test("admin sees its allowed landing but cannot manage users; super-admin can", async ({
    page,
  }) => {
    await login(page, "admin");
    expect((await page.goto("/admin"))?.status()).toBe(200);
    expect((await page.goto("/admin/users"))?.status()).toBe(403);
    await page.goto("/workspace");
    await page.getByRole("button", { name: "로그아웃", exact: true }).click();
    await login(page, "super-admin");
    expect((await page.goto("/admin/users"))?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "사용자 및 역할", exact: true }),
    ).toBeVisible();
    const account = fixtures()["super-admin"];
    await page
      .getByRole("button", { name: `${account?.id} 역할 관리`, exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "역할 변경 저장", exact: true }),
    ).toBeDisabled();
  });
  test("actual signup email confirmation and password recovery use local mailbox and one-time provider links", async ({
    page,
  }) => {
    test.setTimeout(90000);
    const email = `signup-${randomBytes(6).toString("hex")}@fixtures.biz-radar.test`;
    const password = `Initial1-${randomBytes(12).toString("hex")}`;
    const changed = `Changed1-${randomBytes(12).toString("hex")}`;
    await page.goto("/signup");
    await page.getByLabel("이메일", { exact: true }).fill(email);
    await page.getByLabel("비밀번호", { exact: true }).fill(password);
    await page.getByLabel("비밀번호 확인", { exact: true }).fill(password);
    await page
      .getByRole("button", { name: "계정 만들기", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("인증 메일");
    const confirmation = await mailboxLink(email);
    await page.goto(confirmation.href);
    await expect(page).toHaveURL(/\/workspace$/);
    await page.getByRole("button", { name: "로그아웃", exact: true }).click();
    await page.goto("/forgot-password");
    await page.getByLabel("이메일", { exact: true }).fill(email);
    await page
      .getByRole("button", { name: "재설정 메일 받기", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("재설정 메일");
    const recovery = await mailboxLink(email, confirmation.id);
    await page.goto(recovery.href);
    await expect(page).toHaveURL(/\/reset-password$/);
    await page.getByLabel("새 비밀번호", { exact: true }).fill(changed);
    await page.getByLabel("비밀번호 확인", { exact: true }).fill(changed);
    await page
      .getByRole("button", { name: "비밀번호 변경", exact: true })
      .click();
    await expect(page).toHaveURL(/\/login\?message=password_updated$/);
    await page.getByLabel("이메일", { exact: true }).fill(email);
    await page.getByLabel("비밀번호", { exact: true }).fill(password);
    await page.getByRole("button", { name: "로그인", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("비밀번호");
    await page.getByLabel("비밀번호", { exact: true }).fill(changed);
    await page.getByRole("button", { name: "로그인", exact: true }).click();
    await expect(page).toHaveURL(/\/workspace$/);
    await page.getByRole("button", { name: "로그아웃", exact: true }).click();
    await page.goto(recovery.href);
    await expect(page).toHaveURL(/\/login\?error=link_expired$/);
    await expect(page.getByRole("alert")).toContainText("링크가 만료");
  });
});
