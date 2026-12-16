import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newUserAtHome, registerAndConsent } from "./helpers";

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

test("välkomstflödet uppfyller WCAG 2.2 AA enligt axe", async ({ page }) => {
  await registerAndConsent(page);
  await check(page);
  await page.getByRole("button", { name: "Börja" }).click();
  await check(page);
  await page.getByRole("button", { name: "Fortsätt utan namn" }).click();
  await check(page);
  await page.getByRole("checkbox", { name: /Oro som inte släpper/ }).check();
  await page.getByRole("button", { name: "Spara och fortsätt" }).click();
  await expect(page.getByText("Fråga 1 av 8")).toBeVisible();
  await check(page);
});

test("inloggade sidor uppfyller WCAG 2.2 AA enligt axe, i ljust och mörkt läge", async ({ page }) => {
  await newUserAtHome(page);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of [
      "/hem",
      "/lektion/worry-1-1",
      "/dagbok",
      "/matningar",
      "/profil",
      "/konto",
      "/ovningar",
      "/ovningar/andning",
      "/program",
      "/program/plan",
      "/ovningar/orostid",
      "/ovningar/sortera",
      "/ovningar/problem",
      "/ovningar/osakerhet",
      "/ovningar/exponering",
      "/ovningar/jordning",
      "/konto/utskrift",
      "/admin",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await check(page);
    }
  }
});

test("högkontrast och större text uppfyller WCAG 2.2 AA enligt axe", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/profil");
  await page.getByRole("radio", { name: "Störst" }).check();
  await page.getByRole("checkbox", { name: "Högre kontrast" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "2");
  for (const path of ["/hem", "/dagbok"]) {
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
