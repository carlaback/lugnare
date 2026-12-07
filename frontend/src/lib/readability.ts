/** Läsbarhetsinställningarna som attribut på <html> (D-030). */
import type { Settings } from "./schemas";

export const STORAGE_KEY = "lugnare.readability";
export type Readability = Pick<Settings, "text_size" | "reduced_motion" | "high_contrast">;

export function applyReadability(r: Readability) {
  const root = document.documentElement;
  root.dataset.textSize = String(r.text_size);
  root.dataset.motion = r.reduced_motion ? "reduce" : "normal";
  root.dataset.contrast = r.high_contrast ? "high" : "normal";
}

/** Körs i main.tsx innan appen ritas. */
export function applyStoredReadability() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) applyReadability(JSON.parse(stored) as Readability);
  } catch {
    // Privat läge eller trasigt värde: standardinställningar gäller.
  }
}

/** Minskad rörelse: systemets inställning eller appens. */
export function prefersReducedMotion(): boolean {
  return (
    document.documentElement.dataset.motion === "reduce" ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}
