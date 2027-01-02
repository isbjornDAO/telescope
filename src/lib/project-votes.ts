import { LEDGER, type LedgerLine } from "@/lib/treasury";

/** A vote for a project, or for a thing in the shop, is the upvote a post gets, kept the same way: a count, and never who. */
export const VOTE = "👍";
export const voteTarget = (id: string, on: "project" | "merch" = "project") => `${on}:${id}`;

export interface Votes { count: number; mine: boolean }
export type VotesById = Record<string, Votes>;

/** Dollars that went out of Telescope's books to each project. A line says which project it paid. */
export const paidByProject = (lines: LedgerLine[] = LEDGER): Record<string, number> =>
  lines.reduce<Record<string, number>>((paid, { project, usd }) => (project && usd < 0 ? { ...paid, [project]: (paid[project] ?? 0) - usd } : paid), {});

export const PAID = paidByProject();

/** "$1,200", with cents only when there are some. */
export const dollars = (usd: number) => `$${usd.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(usd) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** The most votes first, then the most money through Telescope. Everything else keeps the place it had. */
export function byBacking<T extends { id: string }>(cards: T[], votes: VotesById = {}, paid: Record<string, number> = PAID): T[] {
  const of = (p: T) => [votes[p.id]?.count ?? 0, paid[p.id] ?? 0];
  return cards
    .map((p, at) => ({ p, at, has: of(p) }))
    .sort((a, b) => b.has[0] - a.has[0] || b.has[1] - a.has[1] || a.at - b.at)
    .map(({ p }) => p);
}

/** Has anybody backed it, with a vote or with money? */
export const isBacked = (id: string, votes: VotesById = {}, paid: Record<string, number> = PAID) => Boolean(paid[id] || votes[id]?.count);
