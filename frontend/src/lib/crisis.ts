import { z } from "zod";
import raw from "@content/crisis/lines.sv.json";

const line = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  number: z.string(),
  tel: z.string(),
  hours: z.string(),
  url: z.string().url().optional(),
  source: z.string().url(),
});

export const crisisSchema = z.object({
  version: z.string(),
  verifiedAt: z.string(),
  intro: z.string(),
  lines: z.array(line).min(1),
  evening: z.array(line),
  footer: z.string(),
});

/** Krisnumren byggs in i appen så att krisvyn fungerar utan inloggning och utan nätverk. */
export const crisis = crisisSchema.parse(raw);
export type CrisisLine = z.infer<typeof line>;
