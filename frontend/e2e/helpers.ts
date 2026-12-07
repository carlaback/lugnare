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

/** Registrerar ett nytt konto via magisk länk och lämnar samtycke. Slutar på Hem. */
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
  await expect(page).toHaveURL(/\/hem$/);
  return email;
}
