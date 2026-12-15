/**
 * Innehåll från content/, inbyggt i appen. Samma filer läses av backend.
 * Allt valideras med Zod när appen startar, så att trasigt innehåll upptäcks direkt.
 */
import { z } from "zod";
import themesRaw from "@content/themes/themes.sv.json";
import gad7Raw from "@content/instruments/gad7.sv.json";
import phq9Raw from "@content/instruments/phq9.sv.json";
import safetyRaw from "@content/safety/rules.sv.json";
import exercisesRaw from "@content/exercises/exercises.sv.json";
import programRaw from "@content/program/worry.sv.json";

const themesSchema = z.object({
  version: z.string(),
  question: z.string(),
  hint: z.string(),
  comingSoon: z.string(),
  themes: z.array(
    z.object({ key: z.string(), title: z.string(), description: z.string(), program: z.string().nullable() }),
  ),
});
export const themes = themesSchema.parse(themesRaw);

const instrumentSchema = z.object({
  key: z.enum(["gad7", "phq9"]),
  version: z.string(),
  status: z.enum(["VALIDATED", "NEEDS_VALIDATION"]),
  source: z.string(),
  title: z.string(),
  instruction: z.string(),
  optionalNote: z.string().optional(),
  items: z.array(z.string()),
  options: z.array(z.string()).length(4),
  function: z.object({ question: z.string(), options: z.array(z.string()).length(4) }).optional(),
  bands: z.array(z.number()),
  max: z.number(),
  summaries: z.array(z.string()),
  readMore: z.object({ title: z.string(), text: z.string() }).optional(),
});
export type Instrument = z.infer<typeof instrumentSchema>;
export const gad7 = instrumentSchema.parse(gad7Raw);
export const phq9 = instrumentSchema.parse(phq9Raw);

const safetySchema = z.object({
  rules: z.record(
    z.string(),
    z.object({ care: z.object({ title: z.string(), text: z.string(), button: z.string().optional() }) }),
  ),
});
export const safetyTexts = safetySchema.parse(safetyRaw).rules;

const block = z.object({
  type: z.enum(["p", "list", "note"]),
  text: z.string().optional(),
  items: z.array(z.string()).optional(),
});
export type Block = z.infer<typeof block>;
const card = z.object({ title: z.string(), blocks: z.array(block) });
export type Card = z.infer<typeof card>;

const lessonSchema = z.object({
  key: z.string(),
  version: z.string(),
  status: z.enum(["UTKAST", "PUBLICERAD"]),
  title: z.string(),
  minutes: z.number().max(5),
  summary: z.array(z.string()).min(1).max(3),
  cards: z.array(card).min(1),
  readMore: z.array(card),
  care: z.array(z.string()).default([]),
});
export type Lesson = z.infer<typeof lessonSchema>;

const lessonFiles = import.meta.glob<{ default: unknown }>("../../../content/lessons/*.sv.json", { eager: true });
export const lessons: Record<string, Lesson> = Object.fromEntries(
  Object.values(lessonFiles).map((m) => {
    const lesson = lessonSchema.parse(m.default);
    return [lesson.key, lesson];
  }),
);

/** Texten för en skattning, utan etikett: "Oron har tagit ganska mycket plats …" (D-024). */
export function summaryFor(instrument: Instrument, band: number): string {
  return instrument.summaries[Math.min(band, instrument.summaries.length - 1)] ?? "";
}

/** Plain text att läsa upp: rubrik och block. */
export function cardText(c: Card): string {
  return [c.title, ...c.blocks.map((b) => b.text ?? (b.items ?? []).join(". "))].join(". ");
}

const exerciseSchema = z.object({
  key: z.string(),
  title: z.string(),
  group: z.enum(["oro", "kropp", "nar", "exp", "tanke"]),
  forNow: z.boolean(),
  minutes: z.string(),
  tool: z
    .enum([
      "breath",
      "worry",
      "sort",
      "problem",
      "timer",
      "relax",
      "quick",
      "uncertainty",
      "exposure",
      "defuse",
      "ground",
    ])
    .nullable(),
  timer: z.array(z.number()).nullable().optional(),
  themes: z.array(z.string()),
  evidence: z.object({ level: z.string(), note: z.string() }),
  whenHelps: z.string(),
  why: z.string(),
  how: z.array(z.string()),
  warning: z.string().nullable(),
  audio: z.string().nullable(),
  sources: z.array(z.string()),
});
export type Exercise = z.infer<typeof exerciseSchema>;

const exercisesSchema = z.object({ groups: z.record(z.string(), z.string()), exercises: z.array(exerciseSchema) });
const parsedExercises = exercisesSchema.parse(exercisesRaw);
export const exerciseGroups = parsedExercises.groups;
export const exercises = parsedExercises.exercises;
export const exerciseByKey = (key: string) => exercises.find((e) => e.key === key);

/** Vilka övningar som hör till varje vecka i programmet. */
const programSchema = z.object({ weeks: z.array(z.object({ n: z.number(), exercises: z.array(z.string()) })) });
export const weekExercises = (n: number): Exercise[] =>
  (programSchema.parse(programRaw).weeks.find((w) => w.n === n)?.exercises ?? [])
    .map(exerciseByKey)
    .filter((e): e is Exercise => Boolean(e));
