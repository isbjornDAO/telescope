import data from "./organisations.json";
import type { Socials } from "./socials";
import { STORIES, type Story } from "./stories";

/**
 * What each team says about itself, on its own pages. Every line links to
 * where it came from. Nobody here is a partner or verified until they say so.
 */
export interface TeamNews { date: string; title: string; url: string }
export interface Visit { title: string; place?: string; /** A photo in event-photos.json. */ picture?: string; host?: string; from: string; to: string; what: string; price: string; url: string; /** public/sat photo of the place, when it is not the story's own. */ photo?: string }
export interface Team {
  /** What they work on, in a few words. */
  does?: string;
  /** The GitHub account whose picture is their logo, when their pages do not link it. */
  logo?: string;
  help?: string;
  watch?: string;
  /** Their own accounts, as linked from their own pages. */
  socials?: Socials;
  note?: string;
  noteUrl?: string;
  stats?: { num: string; unit: string; src: string }[];
  plan?: { url: string; items: { by: string; what: string }[] };
  news?: TeamNews[];
  visit?: Visit;
}

const TEAMS = data.teams as Record<string, Team>;
export const CHECKED = data.checked;

export const teamOf = (id: string): Team => TEAMS[id] ?? {};

/** The GitHub account whose picture is the team's logo, when it has one. */
export const logoOwnerOf = (id: string) => teamOf(id).logo ?? teamOf(id).socials?.github?.match(/^https:\/\/github\.com\/([^/]+)$/)?.[1];

/** "2026-12-08" is 8 Dec 2026, "2026-12" is Dec 2026. */
export function shortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d || 1)).toLocaleDateString("en-GB", {
    ...(d && { day: "numeric" }),
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export type NewsWithTeam = TeamNews & { story: Story };

/** Newest first, from every team. */
export const latestNews = (): NewsWithTeam[] =>
  STORIES.flatMap((story) => (teamOf(story.id).news ?? []).map((n) => ({ ...n, story }))).sort((a, b) => b.date.localeCompare(a.date));

export type VisitWithTeam = Visit & { story: Story };

/** Trips that have not started, soonest first. */
export const upcomingVisits = (today: string): VisitWithTeam[] =>
  STORIES.flatMap((story) => {
    const { visit } = teamOf(story.id);
    return visit && visit.from > today ? [{ ...visit, story }] : [];
  }).sort((a, b) => a.from.localeCompare(b.from));
