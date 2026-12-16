/** Zod-scheman för hälsofunktionernas API. Speglar backend/src/lugnare_api/api/. */
import { z } from "zod";

export const themeKey = z.enum(["worry", "panic", "social", "health", "sleep"]);
export type ThemeKey = z.infer<typeof themeKey>;

export const profileSchema = z.object({
  name: z.string().nullable(),
  themes: z.array(themeKey),
  goal: z.string().nullable(),
  age_18: z.boolean(),
  onboarded: z.boolean(),
  program_started_on: z.string().nullable(),
});
export type Profile = z.infer<typeof profileSchema>;

export const settingsSchema = z.object({
  text_size: z.number().int().min(0).max(2),
  reduced_motion: z.boolean(),
  high_contrast: z.boolean(),
  one_thing_mode: z.enum(["auto", "on", "off"]),
  one_thing_active: z.boolean(),
  intro_hidden: z.boolean(),
  worry_time: z.string(),
});
export type Settings = z.infer<typeof settingsSchema>;

export const findingSchema = z.object({
  rule_id: z.string(),
  rule_version: z.number(),
  severity: z.enum(["crisis", "care_first", "care_also", "care_trend"]),
});
export type Finding = z.infer<typeof findingSchema>;

const point = z.object({
  id: z.string(),
  taken_on: z.string(),
  total: z.number(),
  band: z.number(),
  function: z.number().nullable().optional(),
});
export type Point = z.infer<typeof point>;

export const assessmentsSchema = z.object({
  gad7: z.array(point),
  phq9: z.array(point),
  gad7_open: z.boolean(),
  gad7_next_on: z.string().nullable(),
  phq9_due: z.boolean(),
  findings: z.array(findingSchema),
});
export type Assessments = z.infer<typeof assessmentsSchema>;

export const savedAssessmentSchema = z.object({
  total: z.number(),
  band: z.number(),
  findings: z.array(findingSchema),
});
export type SavedAssessment = z.infer<typeof savedAssessmentSchema>;

export const entrySchema = z.object({
  id: z.string(),
  created_at: z.string(),
  postponed: z.boolean(),
  intensity: z.number(),
  topic: z.string(),
  kind: z.enum(["practical", "hypothetical"]).nullable(),
  action: z.string(),
});
export type Entry = z.infer<typeof entrySchema>;

export const summarySchema = z.object({
  days: z.array(z.object({ date: z.string(), count: z.number(), mean: z.number().nullable() })),
  practical: z.number(),
  hypothetical: z.number(),
});
export type JournalSummary = z.infer<typeof summarySchema>;

export const itemSchema = z.object({
  key: z.string(),
  kind: z.enum(["lesson", "task"]),
  type: z.enum(["read", "practice", "log", "measure", "write"]),
  title: z.string(),
  link: z.string(),
  done: z.boolean(),
  minutes: z.number().nullable(),
});
export type PlanItem = z.infer<typeof itemSchema>;

export const programSchema = z.object({
  has_program: z.boolean(),
  key: z.string().nullable(),
  title: z.string().nullable(),
  week: z.number().nullable(),
  weeks: z.array(
    z.object({
      n: z.number(),
      title: z.string(),
      goal: z.string(),
      open: z.boolean(),
      done: z.boolean(),
      unlock_on: z.string(),
      items: z.array(itemSchema),
    }),
  ),
});
export type Program = z.infer<typeof programSchema>;

export const progressSchema = z.object({ position: z.number(), completed: z.boolean() });

export const homeSchema = z.object({
  name: z.string().nullable(),
  onboarded: z.boolean(),
  themes: z.array(themeKey),
  goal: z.string().nullable(),
  next_step: z.object({
    kind: z.enum(["crisis", "lesson", "gad7", "journal", "worry_time", "task", "done"]),
    key: z.string().nullable(),
    link: z.string().nullable(),
    title: z.string().nullable(),
    minutes: z.number().nullable(),
  }),
  findings: z.array(findingSchema),
  week: z.object({ n: z.number(), title: z.string(), goal: z.string(), items: z.array(itemSchema) }).nullable(),
  latest_gad7: z
    .object({ taken_on: z.string(), total: z.number(), band: z.number(), change: z.number().nullable() })
    .nullable(),
  logged_today: z.boolean(),
  intro_hidden: z.boolean(),
});
export type Home = z.infer<typeof homeSchema>;

export const draftSchema = z.object({ data: z.record(z.string(), z.unknown()).nullable() });

export const planSchema = z.object({
  signs: z.string(),
  tools: z.string(),
  actions: z.string(),
  updated_at: z.string().nullable(),
});
export type Plan = z.infer<typeof planSchema>;

export const exerciseEntrySchema = z.object({
  id: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  data: z.record(z.string(), z.unknown()),
});
export type ExerciseEntry = z.infer<typeof exerciseEntrySchema>;

export const exposureCheckSchema = z.object({
  rule_id: z.string(),
  allowed: z.boolean(),
  needs_warning_ack: z.boolean(),
  needs_recent_gad7: z.boolean(),
});
