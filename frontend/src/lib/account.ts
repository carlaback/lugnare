/** Mina uppgifter: export, radering och påminnelser (GDPR art. 15, 17 och 20). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api, setCsrfToken } from "@/lib/api";

const when = z.string().nullable();

export const exportSchema = z.object({
  format: z.literal("lugnare-export"),
  version: z.number(),
  exported_at: z.string(),
  account: z.object({ email: z.string(), created_at: when, last_login_at: when.optional() }),
  consents: z.array(z.object({ kind: z.string(), action: z.string(), text_version: z.string(), at: when })),
  profile: z
    .object({
      name: z.string().optional(),
      themes: z.array(z.string()).optional(),
      goal: z.string().nullable().optional(),
      onboarded_at: when,
      program_started_at: when,
    })
    .passthrough(),
  settings: z.record(z.string(), z.unknown()).nullable(),
  assessments: z.array(
    z.object({
      instrument: z.string(),
      context: z.string(),
      taken_at: when,
      answers: z.array(z.number()),
      function: z.number().nullable().optional(),
      score: z.number().nullable(),
    }),
  ),
  journal: z.array(z.record(z.string(), z.unknown())),
  lessons: z.array(z.object({ lesson: z.string(), position: z.number(), completed_at: when })),
  tasks: z.array(z.object({ task: z.string(), done_at: when })),
  exercise_logs: z.array(z.object({ exercise: z.string(), at: when, duration_s: z.number() })),
  exercise_entries: z.array(
    z.object({ exercise: z.string(), created_at: when, updated_at: when, data: z.record(z.string(), z.unknown()) }),
  ),
  relapse_plan: z.record(z.string(), z.unknown()).nullable(),
  drafts: z.array(z.object({ key: z.string(), updated_at: when, data: z.unknown() })),
  passkeys: z.array(z.object({ name: z.string().nullable(), created_at: when, last_used_at: when })),
  reminders: z.object({ enabled: z.boolean(), send_time: z.string() }).nullable(),
});
export type ExportData = z.infer<typeof exportSchema>;

export const exportKey = ["me", "export"] as const;

/** Exporten hämtas bara när användaren ber om den och cachas inte efteråt. */
export function useExport() {
  return useQuery({
    queryKey: exportKey,
    queryFn: () => api("GET", "/api/me/export", exportSchema),
    gcTime: 0,
    staleTime: 0,
  });
}

/** Laddar ner exporten som en JSON-fil. Filen skapas i webbläsaren och skickas ingen annanstans. */
export async function downloadExport(): Promise<void> {
  const data = await api("GET", "/api/me/export", z.unknown());
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lugnare-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const remindersSchema = z.object({ enabled: z.boolean(), send_time: z.string() });
export type Reminders = z.infer<typeof remindersSchema>;
const remindersKey = ["me", "reminders"] as const;

export function useReminders() {
  return useQuery({ queryKey: remindersKey, queryFn: () => api("GET", "/api/me/reminders", remindersSchema) });
}

export function useSaveReminders() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Reminders) => api("PUT", "/api/me/reminders", remindersSchema, body),
    onSuccess: (data) => qc.setQueryData(remindersKey, data),
  });
}

export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api("DELETE", "/api/me", z.undefined(), { confirm: true }),
    onSuccess: () => {
      setCsrfToken(null);
      qc.clear();
    },
  });
}
