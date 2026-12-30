import { z } from "zod";

/**
 * The hackathon, in one place. Edit HACKATHON to change what /hackathon says.
 * Leave a value null or empty until it is confirmed: the page then says
 * nothing about it, so no date, prize or sponsor is ever promised early.
 */
export interface HackathonConfig {
  name: string;
  tagline: string;
  /** The one problem teams work on. */
  challenge: string | null;
  /** ISO dates. Both null = collecting interest. */
  startsAt: string | null;
  endsAt: string | null;
  prizes: { name: string; amount: string; sponsor?: string }[];
  sponsors: { name: string; url: string }[];
}

export const HACKATHON: HackathonConfig = {
  name: "Telescope Climate Hackathon",
  tagline: "Build something useful for the climate. Online, free to enter, two weeks.",
  challenge: null,
  startsAt: null,
  endsAt: null,
  prizes: [],
  sponsors: [],
};

export type HackathonStage = "interest" | "upcoming" | "building" | "closed";

export function hackathonStage(
  h: Pick<HackathonConfig, "startsAt" | "endsAt">,
  now = new Date()
): HackathonStage {
  if (!h.startsAt || !h.endsAt) return "interest";
  if (now < new Date(h.startsAt)) return "upcoming";
  return now < new Date(h.endsAt) ? "building" : "closed";
}

export const SIGNUP_KINDS = ["BUILDER", "SPONSOR", "HELPER", "PROJECT"] as const;
export type SignupKind = (typeof SIGNUP_KINDS)[number];

/** What each stage accepts. Projects only while building; sponsors any time. */
export function kindsFor(stage: HackathonStage): SignupKind[] {
  if (stage === "building") return ["PROJECT", "BUILDER", "SPONSOR", "HELPER"];
  if (stage === "closed") return ["SPONSOR", "HELPER"];
  return ["BUILDER", "SPONSOR", "HELPER"];
}

const httpUrl = z
  .string()
  .trim()
  .max(300)
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "Use a link that starts with https://");

export const signupSchema = z
  .object({
    kind: z.enum(SIGNUP_KINDS),
    name: z.string().trim().min(1).max(80),
    email: z.string().trim().toLowerCase().email().max(200),
    note: z.string().trim().max(1000).optional(),
    link: httpUrl.optional(),
    shareWithSponsors: z.boolean().default(false),
    /** Hidden from people; only bots fill it. */
    website: z.string().max(200).optional(),
  })
  .refine((v) => v.kind !== "PROJECT" || !!v.link, {
    message: "Add a link to what you built.",
    path: ["link"],
  });

/** One CSV cell. A leading =, +, - or @ is escaped so a spreadsheet never runs it. */
export function csvCell(value: unknown): string {
  const s = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
