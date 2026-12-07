import { expect, test } from "@playwright/test";
import { newUserAtHome } from "./helpers";

test("Akut hjälp nås med ett tryck utan inloggning", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Akut hjälp" }).click();
  const dialog = page.getByRole("dialog", { name: "Behöver du hjälp nu?" });
  await expect(dialog).toBeVisible();
  for (const n of ["112", "90101", "90390", "1177"]) {
    await expect(dialog.getByRole("link", { name: new RegExp(`, ${n}$`) }).first()).toHaveAttribute("href", `tel:${n}`);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("Akut hjälp finns i varje vy när man är inloggad", async ({ page }) => {
  await newUserAtHome(page);
  for (const path of ["/hem", "/ovningar", "/dagbok", "/matningar", "/las-mer", "/konto", "/profil"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Akut hjälp" })).toBeVisible();
  }
});

test("krisvyn går att använda med tangentbordet", async ({ page, isMobile }) => {
  test.skip(isMobile, "Tangentbordsnavigering testas på desktop");
  await page.goto("/");
  await page.getByRole("button", { name: "Akut hjälp" }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Behöver du hjälp nu?" });
  // Fokus flyttas in i dialogen, och resten av sidan går inte att nå med Tab.
  await expect.poll(() => dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
  await expect.poll(() => dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await page.getByRole("button", { name: "Stäng" }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Akut hjälp" })).toBeFocused();
});
