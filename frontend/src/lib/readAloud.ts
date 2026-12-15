/**
 * Texterna som går att lyssna på (D-031, D-036). Samma funktioner används av sidorna och av
 * skriptet som genererar ljudfilerna, så att en inspelning alltid hör till exakt den text som visas.
 * Bara fast innehåll finns här. Text som användaren själv skriver läses aldrig in med extern tjänst.
 */
import manifest from "@/audio-manifest.json";
import { cardText, exercises, lessons, type Exercise, type Lesson } from "@/lib/content";

export const INTRO = [
  "Ett verktyg för självhjälp när oro och ångest tar plats. Det bygger på KBT och forskning.",
  "Det är inte vård och inte till för akuta lägen. Behöver du hjälp nu finns knappen Akut hjälp överst på varje sida.",
  "Det du skriver krypteras och delas inte med någon.",
];

export const introText = (): string => ["Välkommen till Lugnare.", ...INTRO].join(" ");
export const summaryText = (lesson: Lesson): string => ["Kort sagt.", ...lesson.summary].join(" ");
export const exerciseText = (e: Exercise): string => [e.title + ".", e.why, "Så gör du.", ...e.how].join(" ");

/** Alla texter i appen som har en Lyssna-knapp. */
export function allReadAloudTexts(): string[] {
  const texts = [introText()];
  for (const lesson of Object.values(lessons)) {
    texts.push(summaryText(lesson), ...lesson.cards.map(cardText));
  }
  texts.push(...exercises.map(exerciseText));
  return [...new Set(texts)];
}

/**
 * Stabil nyckel för en text (cyrb53, 53 bitar som hex). Ingen säkerhetsfunktion: den behöver
 * bara vara synkron och ändras när texten ändras, så att en gammal inspelning inte spelas upp.
 */
export function textKey(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

export type AudioEntry = { file: string; voice: string; model: string; chars: number };
const entries: Record<string, AudioEntry | undefined> = manifest as Record<string, AudioEntry>;

/** Sökväg till en inspelning av texten, eller null om den inte finns. */
export function audioFor(text: string): string | null {
  const entry = entries[textKey(text)];
  return entry ? `/audio/${entry.file}` : null;
}
