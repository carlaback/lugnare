import { expect, test } from "@playwright/test";
import { finishOnboarding, newUserAtHome, onboard, registerAndConsent } from "./helpers";

test("välkomstflödet: en fråga per skärm, sammanfattning utan etiketter och andning dag 1", async ({ page }) => {
  await registerAndConsent(page);
  await onboard(page, { gad7: "Flertalet dagar" });

  // GAD-7 = 7 × 2 = 14. Visas som "så har du mått", aldrig som en etikett (D-024).
  const main = page.getByRole("main");
  await expect(main.getByText("Oron har tagit ganska mycket plats de senaste två veckorna.")).toBeVisible();
  await expect(main.getByText("14 av 21", { exact: false })).toBeVisible();
  await expect(main.getByText(/måttlig|lindrig|svår ångest/i)).toHaveCount(0);
  // SR-003: 10–14 ger en rekommendation om vårdkontakt.
  await expect(main.getByText("Det kan vara bra att prata med vården")).toBeVisible();

  await page.getByLabel(/Vad vill du ska bli annorlunda/).fill("Sova hela natten");
  await finishOnboarding(page);
  await expect(page.getByRole("button", { name: "Starta 3 minuter" })).toBeVisible();
  await page.getByRole("link", { name: "Till Hem" }).click();

  // Bara en sak idag är på den första veckan: hälsning, nästa steg och Akut hjälp.
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sam");
  await expect(page.getByText("Ditt nästa steg")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Veckans plan" })).toBeHidden();
  await page.getByRole("button", { name: "Visa mer" }).click();
  await expect(page.getByRole("heading", { name: "Veckans plan" })).toBeVisible();
  await expect(page.getByText("Sova hela natten")).toBeVisible();
});

test("välkomstflödet fortsätter där det avbröts", async ({ page }) => {
  await registerAndConsent(page);
  await page.getByRole("button", { name: "Börja" }).click();
  await page.getByRole("button", { name: "Fortsätt utan namn" }).click();
  await page.getByRole("checkbox", { name: /Sömn och grubbel/ }).check();
  await page.getByRole("button", { name: "Spara och fortsätt" }).click();
  for (let i = 1; i <= 3; i++) {
    await expect(page.getByText(`Fråga ${i} av 8`)).toBeVisible();
    await page.getByRole("button", { name: "Inte alls", exact: true }).click();
  }
  await expect(page.getByText("Fråga 4 av 8")).toBeVisible();
  // Svaren sparas som utkast på servern med en kort fördröjning.
  await page.waitForResponse((r) => r.url().includes("/api/drafts/onboarding") && r.request().method() === "PUT");
  await page.reload();
  await expect(page.getByText("Fråga 4 av 8")).toBeVisible();
});

test("PHQ-9 fråga 9 över 0 öppnar krisvyn direkt och visar stöd på Hem", async ({ page }) => {
  await registerAndConsent(page);
  await onboard(page, { phq9: { item9: "Flera dagar" } });
  const dialog = page.getByRole("dialog", { name: "Behöver du hjälp nu?" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("main").getByText("Prata med någon")).toBeVisible();

  await finishOnboarding(page);
  await page.getByRole("link", { name: "Till Hem" }).click();
  // Nästa steg är krisstöd, och appen blockeras inte.
  await page.getByRole("button", { name: "Visa stödlinjer" }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/dagbok");
  await expect(page.getByRole("heading", { name: "Dagbok" })).toBeVisible();
});

test("ett tema utan program visar att fler verktyg kommer", async ({ page }) => {
  await newUserAtHome(page, { theme: "Plötsliga ångestattacker" });
  await page.getByRole("button", { name: "Visa mer" }).click();
  await expect(page.getByText("Fler verktyg för det här kommer", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Veckans plan" })).toBeHidden();
});
