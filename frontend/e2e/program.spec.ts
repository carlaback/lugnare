import { expect, test, type Page } from "@playwright/test";
import { newUserAtHome } from "./helpers";

async function readLesson(page: Page, title: string) {
  await page.goto("/program");
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  while (await page.getByRole("button", { name: "Nästa kort →" }).isVisible()) {
    await page.getByRole("button", { name: "Nästa kort →" }).click();
  }
  await page.getByRole("button", { name: "Klar, tillbaka till Hem" }).click();
  await expect(page).toHaveURL(/\/hem$/);
}

test("en vecka i programmet: lektioner, uppgifter och nästa vecka", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/program");
  const week1 = page.getByRole("region", { name: /Vecka 1/ });
  await expect(week1.getByText("Pågår nu")).toBeVisible();
  // Vecka 2 är stängd tills lektionerna är lästa och det har gått en vecka.
  await expect(
    page.getByRole("region", { name: /Vecka 2/ }).getByText(/Öppnas tidigast .*när vecka 1 är läst/),
  ).toBeVisible();

  await readLesson(page, "Vad oro är");
  await readLesson(page, "Varför oron stannar kvar");

  await page.goto("/program");
  for (const task of ["Skriv en rad i dagboken när oron kommer", "Avslappning 15 minuter, fem dagar"]) {
    await week1.getByRole("button", { name: `${task}: inte klar` }).click();
    await expect(week1.getByRole("button", { name: `${task}: klar` })).toBeVisible();
  }
  await expect(week1.getByText("Klar", { exact: true })).toBeVisible();
  const week2 = page.getByRole("region", { name: /Vecka 2/ });
  await expect(week2.getByText(/Öppnas tidigast/)).toBeVisible();
  await expect(week2.getByText(/när vecka 1 är läst/)).toHaveCount(0);

  // En lektion i en stängd vecka går inte att öppna via adressen.
  await page.goto("/lektion/worry-2-1");
  await expect(page.getByRole("heading", { name: "Lektionen är inte öppen än" })).toBeVisible();
});

test("din plan framåt sparas och går att ändra", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/program/plan");
  await page.getByLabel("Mina tidiga tecken").fill("Sover sämre och dubbelkollar mer");
  await page.getByLabel("Verktyg som hjälper mig").fill("Orostid");
  await page.getByRole("button", { name: "Spara planen" }).click();
  await expect(page.getByText("Planen är sparad.", { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Mina tidiga tecken")).toHaveValue("Sover sämre och dubbelkollar mer");
});
