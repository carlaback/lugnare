/** Svar i ett formulär som visas en fråga i taget (components/QuestionFlow.tsx). */
import type { Instrument } from "./content";

export type Answers = { answers: (number | null)[]; function: number | null };

export function emptyAnswers(instrument: Instrument): Answers {
  return { answers: instrument.items.map(() => null), function: null };
}

/** Antal skärmar: en per fråga, plus funktionsfrågan om formuläret har en. */
export function stepCount(instrument: Instrument): number {
  return instrument.items.length + (instrument.function ? 1 : 0);
}

/** Första obesvarade skärmen, så att ett avbrutet formulär fortsätter där det slutade. */
export function firstOpenStep(instrument: Instrument, a: Answers): number {
  const i = a.answers.findIndex((x) => x === null);
  if (i >= 0) return i;
  return instrument.function && a.function === null ? instrument.items.length : stepCount(instrument);
}
