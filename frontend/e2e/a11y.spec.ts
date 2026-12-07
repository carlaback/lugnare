import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { registerAndConsent } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function check(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
}

test("utloggade sidor uppfyller WCAG 2.2 AA enligt axe", async ({ page }) => {
  for (const path of ["/", "/logga-in", "/integritet"]) {
    await page.goto(path);
    await check(page);
  }
});

test("krisvyn uppfyller WCAG 2.2 AA enligt axe", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Akut hjälp" }).click();
  await check(page);
});

test("inloggade sidor uppfyller WCAG 2.2 AA enligt axe", async ({ page }) => {
  await registerAndConsent(page);
  for (const path of ["/hem", "/konto", "/dagbok"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check(page);
  }
});

test("mörkt läge uppfyller kontrastkraven", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await check(page);
});
