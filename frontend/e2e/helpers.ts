import { expect, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";

export function uniqueEmail(prefix = "e2e"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.se`;
}

/** Hämtar den senaste inloggningslänken som skickats till adressen. */
export async function magicLinkFor(page: Page, email: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const search = await page.request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
        const { messages } = (await search.json()) as { messages: { ID: string }[] };
        const first = messages[0];
        if (!first) return false;
        const msg = await page.request.get(`${MAILPIT}/api/v1/message/${first.ID}`);
        const { Text } = (await msg.json()) as { Text: string };
        link = /https?:\/\/\S+#token=\S+/.exec(Text)?.[0];
        return Boolean(link);
      },
      { timeout: 10_000 },
    )
    .toBe(true);
  return link!;
}

/** Registrerar ett nytt konto via magisk länk och lämnar samtycke. Slutar i välkomstflödet. */
export async function registerAndConsent(page: Page, email = uniqueEmail()): Promise<string> {
  await page.goto("/logga-in");
  await page.getByLabel("E-postadress").fill(email);
  await page.getByRole("button", { name: "Skicka inloggningslänk" }).click();
  await expect(page.getByRole("heading", { name: "Kolla din e-post" })).toBeVisible();

  const link = await magicLinkFor(page, email);
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await expect(page).toHaveURL(/\/samtycke$/);

  await page.getByRole("checkbox", { name: "Jag är 18 år eller äldre." }).check();
  await page.getByRole("checkbox", { name: /Jag samtycker till att Lugnare behandlar/ }).check();
  await page.getByRole("button", { name: "Fortsätt" }).click();
  await expect(page).toHaveURL(/\/valkommen$/);
  return email;
}

type OnboardOptions = { name?: string; theme?: string; gad7?: string; phq9?: "skip" | { item9: string } };

/** Svarar på en fråga i taget: ett tryck per fråga. */
async function answerAll(page: Page, count: number, answer: (i: number) => string) {
  for (let i = 0; i < count; i++) {
    await expect(page.getByText(`Fråga ${i + 1} av ${count}`)).toBeVisible();
    await page.getByRole("button", { name: answer(i), exact: true }).click();
  }
}

/** Går igenom välkomstflödet i UI:t. Slutar på andningsövningen dag 1. */
export async function onboard(page: Page, opts: OnboardOptions = {}) {
  await expect(page.getByRole("heading", { name: "Välkommen till Lugnare" })).toBeVisible();
  await page.getByRole("button", { name: "Börja" }).click();
  await page.getByLabel("Namn eller smeknamn").fill(opts.name ?? "Sam");
  await page.getByRole("button", { name: "Spara och fortsätt" }).click();
  await page.getByRole("checkbox", { name: new RegExp(opts.theme ?? "Oro som inte släpper") }).check();
  await page.getByRole("button", { name: "Spara och fortsätt" }).click();
  // Fråga 8 är funktionsfrågan, med andra svarsalternativ.
  await answerAll(page, 8, (i) => (i === 7 ? "Inte alls" : (opts.gad7 ?? "Flera dagar")));
  await expect(page.getByRole("heading", { name: "Några frågor om ditt humör" })).toBeVisible();
  const phq9 = opts.phq9 ?? "skip";
  if (phq9 === "skip") {
    await page.getByRole("button", { name: "Hoppa över" }).click();
  } else {
    await page.getByRole("button", { name: "Svara på frågorna" }).click();
    await answerAll(page, 9, (i) => (i === 8 ? phq9.item9 : "Inte alls"));
  }
  await expect(page.getByRole("heading", { name: "Så har du mått" })).toBeVisible();
}

export async function finishOnboarding(page: Page) {
  await page.getByRole("button", { name: /^Spara och (börja vecka 1|fortsätt)$/ }).click();
  await expect(page.getByRole("heading", { name: "En sak att göra direkt" })).toBeVisible();
}

/** Nytt konto som har gått igenom välkomstflödet. Slutar på Hem. */
export async function newUserAtHome(page: Page, opts: OnboardOptions = {}): Promise<string> {
  const email = await registerAndConsent(page);
  await onboard(page, opts);
  await finishOnboarding(page);
  await page.getByRole("link", { name: "Till Hem" }).click();
  await expect(page).toHaveURL(/\/hem$/);
  return email;
}
