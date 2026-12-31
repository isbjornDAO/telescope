import { z } from "zod";

/** Ways to be part of it without a project. */
export const HELP = { HEAR: "Tell me when it starts", SPONSOR: "Sponsor it", JUDGE: "Help check the proof", HOST: "Host it in my city or university", RESEARCH: "Tell us what you need" } as const;
export type Help = keyof typeof HELP;
const HELPS = Object.keys(HELP) as [Help, ...Help[]];
/** The ones that are about the tournament. */
export const TOURNAMENT_HELP: Help[] = ["HEAR", "SPONSOR", "JUDGE", "HOST"];

export const SignupBody = z.object({
  kind: z.enum(HELPS),
  name: z.string().trim().min(1, "Add your name.").max(80),
  email: z.string().trim().toLowerCase().email("Check the email address.").max(200),
  note: z.string().trim().max(1000).optional(),
  shareWithSponsors: z.boolean().default(false),
  /** Hidden from people. Only bots fill it. */
  website: z.string().max(200).optional(),
});

/** One CSV cell. A leading =, +, - or @ is escaped so a spreadsheet never runs it. */
export function csvCell(value: unknown): string {
  const s = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
