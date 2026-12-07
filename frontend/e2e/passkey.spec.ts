import { expect, test } from "@playwright/test";
import { registerAndConsent } from "./helpers";

/**
 * Hela passkey-ceremonin med en virtuell autentiserare via Chrome DevTools Protocol.
 * Bara Chromium har stöd för det, så testet körs i desktop-projektet.
 */
test("lägg till passkey och logga in med den", async ({ page, context, browserName, isMobile }) => {
  test.skip(browserName !== "chromium" || isMobile, "Virtuell autentiserare finns bara i Chromium desktop");

  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  await registerAndConsent(page);
  await page.goto("/konto");
  await page.getByRole("button", { name: "Lägg till passkey" }).click();
  await expect(page.getByRole("button", { name: /Ta bort Passkey/ })).toBeVisible();

  await page.getByRole("button", { name: "Logga ut" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/logga-in");
  await page.getByRole("button", { name: "Logga in med passkey" }).click();
  // Kontot har inte gått igenom välkomstflödet, så Hem skickar vidare dit.
  await expect(page).toHaveURL(/\/valkommen$/);

  const session = await page.request.get("/api/auth/session");
  expect((await session.json()).auth_method).toBe("passkey");
});
