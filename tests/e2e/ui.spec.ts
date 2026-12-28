import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("UI foundation", () => {
  for (const width of [360, 390, 768, 1440]) {
    test(`authentication routes fit ${width}px and have accessible fields`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 960 });
      for (const route of [
        "/",
        "/login",
        "/signup",
        "/forgot-password",
        "/reset-password",
      ]) {
        await page.goto(route);
        await expect(page.locator("h1")).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
      }
      await page.goto("/login");
      await expect(page.getByLabel("이메일", { exact: true })).toHaveAttribute(
        "type",
        "email",
      );
      await expect(
        page.getByLabel("비밀번호", { exact: true }),
      ).toHaveAttribute("type", "password");
      await page.getByRole("button", { name: "비밀번호 표시" }).click();
      await expect(
        page.getByLabel("비밀번호", { exact: true }),
      ).toHaveAttribute("type", "text");
      await page.getByRole("button", { name: "비밀번호 숨기기" }).click();
      await expect(
        page.getByLabel("비밀번호", { exact: true }),
      ).toHaveAttribute("type", "password");
    });
  }
  test("login/signup/recovery pages pass automated accessibility checks", async ({
    page,
  }) => {
    for (const route of ["/login", "/signup", "/forgot-password"]) {
      await page.goto(route);
      const scan = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        scan.violations.map((v) => ({ id: v.id, impact: v.impact })),
      ).toEqual([]);
    }
  });
  test("keyboard can reach main content and authentication navigation", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "본문으로 바로가기" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
    await page.getByRole("link", { name: "회원가입", exact: false }).click();
    await expect(page).toHaveURL(/\/signup$/);
  });
});
test.describe("Security foundation", () => {
  test("cross-origin and missing-CSRF writes are rejected before any provider call", async ({
    request,
  }) => {
    const foreign = await request.post("/api/v1/auth/sign-in", {
      headers: { Origin: "https://evil.test" },
      data: { email: "user@example.test", password: "Invalid12345" },
    });
    expect(foreign.status()).toBe(403);
    expect((await foreign.json()).error.code).toBe("ORIGIN_FORBIDDEN");
    const missing = await request.post("/api/v1/auth/sign-in", {
      headers: { Origin: "http://127.0.0.1:3000" },
      data: { email: "user@example.test", password: "Invalid12345" },
    });
    expect(missing.status()).toBe(403);
    expect((await missing.json()).error.code).toBe("CSRF_INVALID");
  });
  test("invalid callback is redirected to a clean internal URL", async ({
    request,
  }) => {
    const result = await request.get(
      "/auth/confirm?token_hash=invalid&type=signup&next=https://evil.test",
      { maxRedirects: 0 },
    );
    expect(result.status()).toBe(303);
    expect(result.headers().location).toBe(
      "http://127.0.0.1:3000/login?error=link_expired",
    );
  });
  test("per-response CSP nonce is present and auth HTML is never publicly cached", async ({
    request,
  }) => {
    const a = await request.get("/login");
    const b = await request.get("/login");
    const policy = a.headers()["content-security-policy"] || "";
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("'nonce-");
    expect(policy).not.toBe(b.headers()["content-security-policy"]);
    expect(a.headers()["cache-control"]).toContain("no-store");
    expect(a.headers()["x-content-type-options"]).toBe("nosniff");
  });
});
