import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Consent } from "./Consent";

const text = {
  version: "v1",
  status: "UTKAST",
  age: { label: "Jag är 18 år eller äldre.", help: "Hjälp" },
  healthData: { title: "Samtycke", paragraphs: ["Stycke ett."], label: "Jag samtycker." },
};
const me = {
  id: "u",
  email: "a@b.se",
  consent: { age_18: false, health_data_art9: false },
  needs_consent: true,
  consent_text_version: "v1",
};

function json(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }),
  );
}

describe("samtycke", () => {
  const calls: { url: string; body?: string }[] = [];

  beforeEach(() => {
    calls.length = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, body: init?.body as string | undefined });
        if (url === "/api/consent/text") return json(text);
        if (url === "/api/me") return json(me);
        if (url === "/api/consent") return json({ ok: true }, 201);
        return json({}, 404);
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  function renderConsent() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <Consent />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it("kräver två separata, aktiva val och inget är förifyllt", async () => {
    renderConsent();
    const age = await screen.findByRole("checkbox", { name: text.age.label });
    const health = screen.getByRole("checkbox", { name: text.healthData.label });
    const submit = screen.getByRole("button", { name: "Fortsätt" });
    expect(age).not.toBeChecked();
    expect(health).not.toBeChecked();
    expect(submit).toBeDisabled();

    await userEvent.click(age);
    expect(submit).toBeDisabled();
    await userEvent.click(health);
    expect(submit).toBeEnabled();
  });

  it("skickar textversionen som användaren har sett", async () => {
    renderConsent();
    await userEvent.click(await screen.findByRole("checkbox", { name: text.age.label }));
    await userEvent.click(screen.getByRole("checkbox", { name: text.healthData.label }));
    await userEvent.click(screen.getByRole("button", { name: "Fortsätt" }));
    const post = calls.find((c) => c.url === "/api/consent");
    expect(JSON.parse(post?.body ?? "{}")).toEqual({
      age_confirmed: true,
      health_data_consent: true,
      text_version: "v1",
    });
  });
});
