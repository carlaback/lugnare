/**
 * Läsbarhetsinställningarna (textstorlek, minskad rörelse, högkontrast) sparas på kontot
 * och sätts som attribut på <html>. En kopia sparas lokalt, så att sidan inte hoppar
 * när den laddas. Inställningarna är inte hälsodata (D-030).
 */
import { useEffect } from "react";
import { applyReadability, STORAGE_KEY } from "@/lib/readability";
import type { Settings } from "@/lib/schemas";

export function ReadabilitySync({ settings }: { settings: Settings | undefined }) {
  useEffect(() => {
    if (!settings) return;
    const r = {
      text_size: settings.text_size,
      reduced_motion: settings.reduced_motion,
      high_contrast: settings.high_contrast,
    };
    applyReadability(r);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(r));
    } catch {
      // Inget att göra.
    }
  }, [settings]);
  return null;
}
