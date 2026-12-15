import { expect, test } from "@playwright/test";
import { magicLinkFor, newUserAtHome } from "./helpers";

test("export: utskriftsvyn och JSON-filen innehåller det användaren har skrivit", async ({ page }) => {
  await newUserAtHome(page, { name: "Robin" });
  await page.goto("/dagbok");
  await page.getByLabel(/Vad handlar den om/).fill("Oro inför mötet på fredag");
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByText("Sparat. Bra att du skrev.")).toBeVisible();

  await page.goto("/konto");
  await page.getByRole("link", { name: "Visa för utskrift eller PDF" }).click();
  await expect(page.getByRole("heading", { name: "Din data i Lugnare", level: 1 })).toBeVisible();
  await expect(page.getByText("Oro inför mötet på fredag")).toBeVisible();
  await expect(page.getByText("Namn: Robin")).toBeVisible();
  await expect(page.getByRole("button", { name: "Skriv ut eller spara som PDF" })).toBeEnabled();

  // Vid utskrift döljs meny och knappar.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Skriv ut eller spara som PDF" })).toBeHidden();
  await expect(page.getByText("Oro inför mötet på fredag")).toBeVisible();
  await page.emulateMedia({ media: "screen" });

  await page.goto("/konto");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Ladda ner som fil (JSON)" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^lugnare-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  const fs = await import("node:fs/promises");
  const data = JSON.parse(await fs.readFile(path, "utf8")) as {
    journal: { topic: string }[];
    profile: { name: string };
  };
  expect(data.journal[0]?.topic).toBe("Oro inför mötet på fredag");
  expect(data.profile.name).toBe("Robin");
});

test("påminnelser är avstängda tills användaren slår på dem", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/konto");
  const toggle = page.getByRole("checkbox", { name: "Skicka en påminnelse per mejl" });
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await page.getByLabel("Klockan").fill("07:30");
  await expect(page.getByRole("status").filter({ hasText: "Sparat." })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Skicka en påminnelse per mejl" })).toBeChecked();
  await expect(page.getByLabel("Klockan")).toHaveValue("07:30");
});

test("radering kräver bekräftelse, tar bort allt och loggar ut", async ({ page }) => {
  const email = await newUserAtHome(page);
  await page.goto("/konto");
  await page.getByRole("button", { name: "Radera kontot" }).click();
  const confirm = page.getByRole("button", { name: "Radera mitt konto och all data" });
  await expect(confirm).toBeDisabled();
  await page.getByRole("checkbox", { name: /Jag förstår att allt raderas/ }).check();
  await confirm.click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Ditt konto och allt du skrev är raderat.")).toBeVisible();
  await page.goto("/hem");
  await expect(page).toHaveURL(/\/logga-in/);

  // Samma adress ger ett nytt, tomt konto som börjar med samtycket.
  await page.getByLabel("E-postadress").fill(email);
  await page.getByRole("button", { name: "Skicka inloggningslänk" }).click();
  await expect(page.getByRole("heading", { name: "Kolla din e-post" })).toBeVisible();
  const link = await magicLinkFor(page, email);
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await expect(page).toHaveURL(/\/samtycke$/);
});

test("admin syns inte för vanliga användare", async ({ page }) => {
  await newUserAtHome(page);
  await page.goto("/konto");
  await expect(page.getByRole("link", { name: "Till admin" })).toHaveCount(0);
  await page.goto("/admin");
  await expect(page.getByText("Du har inte behörighet till den här sidan.")).toBeVisible();
});
