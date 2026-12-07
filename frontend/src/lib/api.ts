/**
 * Anrop till API:t. Alla svar valideras med Zod innan de används.
 *
 * - Samma ursprung: sessionskakan skickas automatiskt (HttpOnly, går inte att läsa i JS).
 * - Anrop som ändrar något skickar X-CSRF-Token, som vi får från /api/auth/session.
 * - 401 betyder att sessionen är slut. Då skickas användaren till inloggningen.
 */
import { z } from "zod";

let csrfToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const errorSchema = z.object({ detail: z.string() }).partial();

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export async function api<T>(method: Method, path: string, schema: z.ZodType<T>, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET" && csrfToken) headers["X-CSRF-Token"] = csrfToken;

  const res = await fetch(path, {
    method,
    headers,
    credentials: "same-origin",
    cache: "no-store",
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (res.status === 401) {
    csrfToken = null;
    onUnauthorized?.();
  }
  if (!res.ok) {
    const parsed = errorSchema.safeParse(await res.json().catch(() => ({})));
    throw new ApiError(res.status, parsed.data?.detail ?? "Något gick fel. Försök igen.");
  }
  if (res.status === 204) return schema.parse(undefined);
  return schema.parse(await res.json());
}

export const okSchema = z.object({ ok: z.literal(true) });

export const sessionSchema = z.object({
  user_id: z.string(),
  email: z.string(),
  role: z.enum(["user", "admin"]),
  auth_method: z.enum(["magic_link", "passkey"]),
  csrf_token: z.string(),
  idle_timeout_minutes: z.number(),
});
export type Session = z.infer<typeof sessionSchema>;

export const meSchema = z.object({
  id: z.string(),
  email: z.string(),
  consent: z.object({ age_18: z.boolean(), health_data_art9: z.boolean() }),
  needs_consent: z.boolean(),
  consent_text_version: z.string(),
});
export type Me = z.infer<typeof meSchema>;

export const consentTextSchema = z.object({
  version: z.string(),
  status: z.string(),
  reviewNote: z.string().optional(),
  age: z.object({ label: z.string(), help: z.string() }),
  healthData: z.object({
    title: z.string(),
    paragraphs: z.array(z.string()),
    label: z.string(),
  }),
});
export type ConsentText = z.infer<typeof consentTextSchema>;

export const optionsSchema = z.object({
  challenge_id: z.string(),
  options: z.record(z.string(), z.unknown()),
});

export const passkeySchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  created_at: z.string(),
  last_used_at: z.string().nullable(),
});
export type PasskeyInfo = z.infer<typeof passkeySchema>;
