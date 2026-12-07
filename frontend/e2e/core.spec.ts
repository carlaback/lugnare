import { expect, test, type Page } from "@playwright/test";
import { newUserAtHome } from "./helpers";

async function readLesson(page: Page) {
  while (await page.getByRole("button", { name: "Nästa kort →" }).isVisible()) {
    await page.getByRole("button", { name: "Nästa kort →" }).click();
  }
  await page.getByRole("button", { name: "Klar, tillbaka till Hem" }).click();
  await expect(page).toHaveURL(/\/hem$/);
}

test("låg ork: dagens nästa steg nås och klaras med högst tre tryck från Hem", async ({ page }) => {
  await newUserAtHome(page);

  // Steg 1 är veckans första lektion. Den nås med ett tryck.
  await page.getByRole("link", { name: "Läs lektionen →" }).click();
  await expect(page.getByRole("heading", { name: "Vad oro är", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kort sagt" })).toBeVisible();
  await readLesson(page);
  await page.getByRole("link", { name: "Läs lektionen →" }).click();
  await expect(page.getByRole("heading", { name: "Varför oron stannar kvar", level: 1 })).toBeVisible();
  await readLesson(page);

  // Mätningen är låst, så nästa steg är dagboken: två tryck.
  let taps = 0;
  await page.getByRole("link", { name: "Skriv i dagboken →" }).click();
  taps++;
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  taps++;
  await expect(page.getByText("Sparat. Bra att du skrev.")).toBeVisible();
  expect(taps).toBeLessThanOrEqual(3);

  await page.getByRole("link", { name: "Hem" }).first().click();
  await expect(page.getByRole("heading", { name: "Skriv en rad i dagboken när oron kommer" })).toBeVisible();
});

test("läspositionen sparas i lektionen", async ({ page }) => {
  await newUserAtHome(page);
  await page.getByRole("link", { name: "Läs lektionen →" }).click();
  await page.getByRole("button", { name: "Nästa kort →" }).click();
  await page.getByRole("button", { name: "Nästa kort →" }).click();
  await expect(page.getByText("Kort 3 av 5")).toBeVisible();
  await page.waitForResponse((r) => r.url().includes("/progress") && r.request().method() === "PUT");
  await page.reload();
  await expect(page.getByText("Kort 3 av 5")).toBeVisible();
});

test("GAD-7 är låst i sju dagar efter mätningen", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/matningar");
  await expect(page.getByRole("heading", { name: /^Nästa mätning:/ })).toBeVisible();
  await expect(page.getByText("Att mäta oftare kan bli ett sätt att söka lugn", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Mår du mycket sämre?" }).click();
  await expect(page.getByRole("dialog", { name: "Behöver du hjälp nu?" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("img", { name: "Graf över mätningarna över tid" })).toBeVisible();
});

test("dagboken: skriva, ändra och ta bort", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/dagbok");
  await page.getByLabel("Vad handlar den om?").fill("Mejlet till chefen");
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Mejlet till chefen" });
  await expect(row).toBeVisible();

  await row.getByRole("button", { name: "Ändra" }).click();
  await page.getByRole("listitem").getByLabel("Vad gjorde du?").fill("Gick en promenad");
  await page.getByRole("button", { name: "Spara ändringen" }).click();
  await expect(row.getByText("Gick en promenad")).toBeVisible();

  await row.getByRole("button", { name: "Ta bort" }).click();
  await row.getByRole("button", { name: "Ta bort för gott" }).click();
  await expect(page.getByText("Inga rader än.")).toBeVisible();
});

test("profilen: namn, teman och läsbarhet sparas på kontot", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/profil");
  await page.getByLabel("Namn eller smeknamn").fill("Alex");
  await page.getByRole("checkbox", { name: /Sömn och grubbel/ }).check();
  await page.getByRole("button", { name: "Spara ändringarna" }).click();
  await expect(page.getByText("Sparat.")).toBeVisible();
  await page.getByRole("radio", { name: "Större" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "1");
  await page.getByRole("radio", { name: "Aldrig, visa allt" }).check();

  await page.goto("/hem");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Alex");
  await expect(page.getByRole("heading", { name: "Veckans plan" })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "1");
});
