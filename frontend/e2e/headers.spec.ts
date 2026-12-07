import { expect, test } from "@playwright/test";

test("sidan har strikt CSP och säkerhetsheaders", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  const csp = h["content-security-policy"] ?? "";
  expect(csp).toContain("script-src 'self'");
  expect(csp).not.toContain("unsafe-inline");
  expect(csp).not.toContain("unsafe-eval");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["cross-origin-opener-policy"]).toBe("same-origin");
  expect(h["permissions-policy"]).toContain("camera=()");
  expect(h["cache-control"]).toBe("no-store");
});

test("API-svar cachas aldrig", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.headers()["cache-control"]).toContain("no-store");
});

test("sidan laddar utan CSP-fel i konsolen", async ({ page }) => {
  const errors: string[] = [];
  // Ett 401 från sessionskontrollen är förväntat när man inte är inloggad. Här letar vi efter CSP-blockeringar.
  page.on(
    "console",
    (m) => m.type() === "error" && /Content.Security.Policy|Refused to/i.test(m.text()) && errors.push(m.text()),
  );
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});
