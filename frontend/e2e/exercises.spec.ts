import { expect, test } from "@playwright/test";
import { newUserAtHome } from "./helpers";

test("biblioteket filtreras efter teman men allt går att visa", async ({ page }) => {
  await newUserAtHome(page, { theme: "Plötsliga ångestattacker" });
  await page.goto("/ovningar");
  await expect(page.getByRole("heading", { name: "Jobbigt just nu?" })).toBeVisible();
  await expect(page.getByText("Visar övningar för det du valt att få hjälp med.")).toBeVisible();
  // Problemlösning är inte taggad för ångestattacker, men finns när man visar alla.
  await expect(page.getByRole("link", { name: /^Problemlösning/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Visa alla" }).click();
  await expect(page.getByRole("link", { name: /^Problemlösning/ })).toBeVisible();
});

test("sortera oro och spara i dagboken", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/ovningar/sortera");
  await page.getByLabel("Vad oroar dig?").fill("Räkningen för bilen");
  await page.getByRole("group", { name: "Finns problemet nu?" }).getByRole("button", { name: "Ja" }).click();
  await page
    .getByRole("group", { name: /Kan du göra något/ })
    .getByRole("button", { name: "Ja" })
    .click();
  await expect(page.getByText("Praktisk oro.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Spara i dagboken" }).click();
  await expect(page.getByText("Sparat i dagboken.")).toBeVisible();
  await page.goto("/dagbok");
  await expect(page.getByRole("listitem").filter({ hasText: "Räkningen för bilen" })).toContainText("Praktisk");
});

test("orostid: skjut upp, sortera och använd timern", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/ovningar/orostid");
  await page.getByLabel("Skjut upp en ny oro").fill("Mammas hälsa");
  await page.getByRole("button", { name: "Skjut upp", exact: true }).click();
  const item = page.getByRole("listitem").filter({ hasText: "Mammas hälsa" });
  await expect(item).toBeVisible();
  await item.getByRole("button", { name: "Hypotetisk: släpp den" }).click();
  await expect(item).toHaveCount(0);
  await page.getByRole("button", { name: "Starta orostiden" }).click();
  await expect(page.getByRole("button", { name: "Avsluta" })).toBeVisible();
  // Timern fortsätter efter en omladdning.
  await page.reload();
  await expect(page.getByRole("button", { name: "Avsluta" })).toBeVisible();
  await page.getByRole("button", { name: "Avsluta" }).click();
});

test("problemlösning och osäkerhetsexperiment sparas", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/ovningar/problem");
  await page.getByLabel("1. Problemet, konkret").fill("Deklarationen");
  await page.getByLabel("5. Första steget, och när jag gör det").fill("Logga in på lördag");
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByText("Första steget: Logga in på lördag")).toBeVisible();

  await page.goto("/ovningar/osakerhet");
  await page.getByLabel("Situation").fill("Skicka mejl utan att läsa om");
  await page.getByLabel("Vad tror jag ska hända?").fill("Ett pinsamt fel");
  await page.getByRole("button", { name: "Spara experimentet" }).click();
  const item = page.getByRole("listitem").filter({ hasText: "Skicka mejl utan att läsa om" });
  await item.getByLabel("Vad hände faktiskt?").fill("Inget alls");
  await item.getByRole("button", { name: "Spara utfallet" }).click();
  await expect(item.getByText("Hände: Inget alls")).toBeVisible();
});

test("skriven oroexponering kräver att varningen är läst (SR-005)", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/ovningar/exponering");
  await expect(page.getByText("Gör inte övningen själv", { exact: false })).toBeVisible();
  await expect(page.getByLabel(/Ditt värsta scenario/)).toHaveCount(0);
  await page.getByRole("button", { name: "Jag har läst varningen" }).click();
  // Mätningen i välkomstflödet räknas som en GAD-7 de senaste 7 dagarna.
  await page.getByLabel(/Ditt värsta scenario/).fill("Jag sitter i köket när telefonen ringer.");
  await page.getByRole("button", { name: "Spara och börja läsa" }).click();
  await page.getByRole("button", { name: "Starta timern" }).click();
  await page.getByRole("button", { name: "Avsluta" }).click();
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByText("Sparat. Bra jobbat", { exact: false })).toBeVisible();
});

test("enkla verktyg: defusion och jordning", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/ovningar/defusion");
  await page.getByLabel("Din orostanke").fill("Jag kommer att misslyckas");
  await expect(page.getByText("Jag har tanken att jag kommer att misslyckas.", { exact: true })).toBeVisible();
  await page.goto("/ovningar/jordning");
  await expect(page.getByText("saker du ser", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Nästa" }).click();
  await expect(page.getByText("saker du känner med kroppen", { exact: true })).toBeVisible();
});
