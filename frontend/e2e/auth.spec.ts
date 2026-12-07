import { expect, test } from "@playwright/test";
import { magicLinkFor, registerAndConsent, uniqueEmail } from "./helpers";

test("registrering med magisk länk leder till samtycke och sedan välkomstflödet", async ({ page }) => {
  await registerAndConsent(page);
  await expect(page.getByRole("heading", { name: "Välkommen till Lugnare" })).toBeVisible();
  // En sak i taget: ingen meny under välkomstflödet.
  await expect(page.getByRole("navigation", { name: "Huvudmeny" })).toBeHidden();
});

test("hälsodelar kräver samtycke", async ({ page }) => {
  const email = uniqueEmail();
  await page.goto("/logga-in");
  await page.getByLabel("E-postadress").fill(email);
  await page.getByRole("button", { name: "Skicka inloggningslänk" }).click();
  const link = await magicLinkFor(page, email);
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await expect(page).toHaveURL(/\/samtycke$/);
  await page.goto("/dagbok");
  await expect(page).toHaveURL(/\/samtycke$/);
});

test("en magisk länk fungerar bara en gång", async ({ page, browser }) => {
  const email = uniqueEmail();
  await page.goto("/logga-in");
  await page.getByLabel("E-postadress").fill(email);
  await page.getByRole("button", { name: "Skicka inloggningslänk" }).click();
  const path = (await magicLinkFor(page, email)).replace(/^https?:\/\/[^/]+/, "");
  await page.goto(path);
  await expect(page).toHaveURL(/\/samtycke$/);

  const other = await browser.newContext();
  const second = await other.newPage();
  await second.goto(path);
  await expect(second.getByRole("alert")).toContainText("ogiltig eller har gått ut");
  await other.close();
});

test("utloggning ogiltigförklarar sessionen på servern", async ({ page, context }) => {
  await registerAndConsent(page);
  const cookies = await context.cookies();
  await page.goto("/konto");
  await page.getByRole("button", { name: "Logga ut" }).click();
  await expect(page).toHaveURL(/\/$/);

  // Samma kaka som före utloggningen ska inte längre fungera.
  await context.addCookies(cookies);
  const res = await page.request.get("/api/auth/session");
  expect(res.status()).toBe(401);
});

test("inloggning visar samma svar oavsett om kontot finns", async ({ page }) => {
  const send = (email: string) =>
    page.request.post("/api/auth/magic-link", {
      data: { email },
      headers: { Origin: new URL(page.url() || "http://localhost:8080").origin },
    });
  await page.goto("/");
  const email = await registerAndConsent(page);
  const existing = await send(email);
  const unknown = await send(uniqueEmail("finnsinte"));
  expect(existing.status()).toBe(unknown.status());
  expect(await existing.json()).toEqual(await unknown.json());
});
