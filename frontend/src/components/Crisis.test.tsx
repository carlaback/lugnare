import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { crisis } from "@/lib/crisis";
import { CrisisButton, CrisisProvider } from "./Crisis";

describe("krisvyn", () => {
  it("innehåller de nummer som säkerhetsreglerna kräver", () => {
    const numbers = crisis.lines.map((l) => l.number);
    for (const n of ["112", "1177", "90101", "90390"]) expect(numbers).toContain(n);
  });

  it("varje nummer har en källa och ett kontrolldatum", () => {
    expect(crisis.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const l of [...crisis.lines, ...crisis.evening]) expect(l.source).toMatch(/^https:\/\//);
  });

  it("öppnas med ett tryck och har ringlänkar", async () => {
    render(
      <CrisisProvider>
        <CrisisButton />
      </CrisisProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Akut hjälp" }));
    const dialog = screen.getByRole("dialog", { name: "Behöver du hjälp nu?" });
    expect(dialog).toHaveAttribute("open");
    expect(screen.getByRole("link", { name: /Ring Mind Självmordslinjen, 90101/ })).toHaveAttribute(
      "href",
      "tel:90101",
    );
    expect(screen.getByRole("link", { name: /Ring Akut fara för liv, 112/ })).toHaveAttribute("href", "tel:112");

    await userEvent.click(screen.getByRole("button", { name: "Stäng" }));
    expect(dialog).not.toHaveAttribute("open");
  });
});
