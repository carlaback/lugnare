/** Frågor och ändringar mot API:t, samlade så att cachenycklarna bara finns på ett ställe. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./api";
import {
  assessmentsSchema,
  entrySchema,
  exerciseEntrySchema,
  exposureCheckSchema,
  homeSchema,
  planSchema,
  profileSchema,
  programSchema,
  savedAssessmentSchema,
  settingsSchema,
  summarySchema,
  type Entry,
  type Plan,
  type Profile,
  type Settings,
} from "./schemas";

export const keys = {
  profile: ["profile"],
  settings: ["settings"],
  home: ["home"],
  assessments: ["assessments"],
  journal: ["journal"],
  journalSummary: ["journal-summary"],
  program: ["program"],
  plan: ["plan"],
} as const;

export const useProfile = (enabled = true) =>
  useQuery({ queryKey: keys.profile, queryFn: () => api("GET", "/api/profile", profileSchema), enabled });
export const useSettings = (enabled = true) =>
  useQuery({ queryKey: keys.settings, queryFn: () => api("GET", "/api/settings", settingsSchema), enabled });
export const useHome = () => useQuery({ queryKey: keys.home, queryFn: () => api("GET", "/api/home", homeSchema) });
export const useAssessments = () =>
  useQuery({ queryKey: keys.assessments, queryFn: () => api("GET", "/api/assessments", assessmentsSchema) });
export const useJournal = () =>
  useQuery({ queryKey: keys.journal, queryFn: () => api("GET", "/api/journal", z.array(entrySchema)) });
export const useJournalSummary = () =>
  useQuery({ queryKey: keys.journalSummary, queryFn: () => api("GET", "/api/journal/summary", summarySchema) });
export const useProgram = () =>
  useQuery({ queryKey: keys.program, queryFn: () => api("GET", "/api/program", programSchema) });

/** Efter en ändring: läs om allt som Hem och planen bygger på. */
function useInvalidateHealth() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [keys.home, keys.program, keys.assessments, keys.journal, keys.journalSummary].map((k) =>
        qc.invalidateQueries({ queryKey: k }),
      ),
    );
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (body: Partial<Pick<Profile, "name" | "themes" | "goal">>) =>
      api("PATCH", "/api/profile", profileSchema, body),
    onSuccess: async (profile) => {
      qc.setQueryData(keys.profile, profile);
      await invalidate();
    },
  });
}

export function useCompleteOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api("POST", "/api/onboarding/complete", profileSchema),
    onSuccess: (profile) => {
      qc.setQueryData(keys.profile, profile);
      void qc.invalidateQueries({ queryKey: keys.settings });
    },
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<Omit<Settings, "one_thing_active">>) =>
      api("PATCH", "/api/settings", settingsSchema, body),
    // Visa ändringen direkt, och backa om servern inte sparade den.
    onMutate: (body) => {
      const previous = qc.getQueryData<Settings>(keys.settings);
      if (previous) qc.setQueryData(keys.settings, { ...previous, ...body });
      return { previous };
    },
    onError: (_e, _body, ctx) => {
      if (ctx?.previous) qc.setQueryData(keys.settings, ctx.previous);
    },
    onSuccess: (settings) => {
      qc.setQueryData(keys.settings, settings);
      void qc.invalidateQueries({ queryKey: keys.home });
    },
  });
}

export function useSaveAssessment() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (body: { instrument: "gad7" | "phq9"; answers: number[]; function?: number | null }) =>
      api("POST", "/api/assessments", savedAssessmentSchema, body),
    onSuccess: () => invalidate(),
  });
}

export type EntryInput = Pick<Entry, "intensity" | "topic" | "kind" | "action" | "postponed">;

export function useCreateEntry() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (body: EntryInput) => api("POST", "/api/journal", entrySchema, body),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateEntry() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<EntryInput> & { id: string }) =>
      api("PATCH", `/api/journal/${encodeURIComponent(id)}`, entrySchema, body),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteEntry() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (id: string) => api("DELETE", `/api/journal/${encodeURIComponent(id)}`, z.undefined()),
    onSuccess: () => invalidate(),
  });
}

export function useSetTask() {
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: ({ key, done }: { key: string; done: boolean }) =>
      api("PUT", `/api/tasks/${encodeURIComponent(key)}`, programSchema, { done }),
    onSuccess: () => invalidate(),
  });
}

export function useLogExercise() {
  return useMutation({
    mutationFn: ({ key, duration }: { key: string; duration: number }) =>
      api("POST", `/api/exercises/${encodeURIComponent(key)}/log`, z.object({ ok: z.literal(true) }), {
        duration_s: duration,
      }),
  });
}

export const usePlan = () => useQuery({ queryKey: keys.plan, queryFn: () => api("GET", "/api/plan", planSchema) });

export function useSavePlan() {
  const qc = useQueryClient();
  const invalidate = useInvalidateHealth();
  return useMutation({
    mutationFn: (body: Pick<Plan, "signs" | "tools" | "actions">) => api("PUT", "/api/plan", planSchema, body),
    onSuccess: async (plan) => {
      qc.setQueryData(keys.plan, plan);
      await invalidate();
    },
  });
}

export type EntryKey = "problem" | "osakerhet" | "exponering";

export const useExerciseEntries = (key: EntryKey) =>
  useQuery({
    queryKey: ["exercise-entries", key],
    queryFn: () => api("GET", `/api/exercises/${key}/entries`, z.array(exerciseEntrySchema)),
  });

export function useSaveExerciseEntry(key: EntryKey) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: Record<string, unknown> }) =>
      id
        ? api("PATCH", `/api/exercises/${key}/entries/${encodeURIComponent(id)}`, exerciseEntrySchema, data)
        : api("POST", `/api/exercises/${key}/entries`, exerciseEntrySchema, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exercise-entries", key] }),
  });
}

export function useDeleteExerciseEntry(key: EntryKey) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api("DELETE", `/api/exercises/${key}/entries/${encodeURIComponent(id)}`, z.undefined()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exercise-entries", key] }),
  });
}

export const useExposureCheck = () =>
  useQuery({
    queryKey: ["exposure-check"],
    queryFn: () => api("GET", "/api/exercises/exponering/check", exposureCheckSchema),
  });

export function useAcknowledgeExposure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api("POST", "/api/exercises/exponering/ack", exposureCheckSchema),
    onSuccess: (check) => qc.setQueryData(["exposure-check"], check),
  });
}
