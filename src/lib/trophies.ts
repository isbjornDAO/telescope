/**
 * The trophies on a profile. Each counts something other people can see or have checked, never votes, anonymous
 * posts or anything private. Change what a medal takes here only. Safe in the browser.
 */
export const MEDALS = ["bronze", "silver", "gold"] as const;
export type Medal = (typeof MEDALS)[number];

export const TROPHIES = [
  { id: "result", name: "Proven result", one: "result an admin has checked", many: "results an admin has checked", takes: [1, 2, 4] },
  { id: "builder", name: "Builder", one: "project on Telescope", many: "projects on Telescope", takes: [1, 3, 6] },
  { id: "published", name: "Finished work", one: "finished piece an admin has checked", many: "finished pieces an admin has checked", takes: [1, 3, 10] },
  { id: "talk", name: "In the talk", one: "conversation joined by name", many: "conversations joined by name", takes: [5, 25, 100] },
  { id: "host", name: "Host", one: "live event held", many: "live events held", takes: [1, 3, 10] },
  { id: "regular", name: "Regular", one: "month claimed", many: "months claimed", takes: [2, 6, 12] },
] as const;
export type TrophyId = (typeof TROPHIES)[number]["id"];

/** One number for each person who has any. */
export type Tally = Record<TrophyId, number[]>;

export interface Trophy {
  id: TrophyId;
  count: number;
  medal: Medal | null;
  /** Share of members with this medal or better, 1 to 100. Null while there are too few people for it to mean anything. */
  share: number | null;
}

/** Below this many members a share says more about how new the site is than about the person. */
export const ENOUGH = 20;

const reached = (takes: readonly number[], count: number) => takes.filter((n) => count >= n).length;

export function medalFor(id: TrophyId, count: number): Medal | null {
  const step = reached(TROPHIES.find((t) => t.id === id)!.takes, count);
  return step ? MEDALS[step - 1] : null;
}

/** A shelf in short: enough for the ring around a face and the card that opens on it. */
export interface Medals {
  /** One for each trophy, in the order of TROPHIES. */
  medals: (Medal | null)[];
  /** What each was counted from, in the same order. */
  counts: number[];
  best: Medal | null;
  won: number;
}

export function medalsFrom(counts: number[]): Medals {
  const medals = TROPHIES.map(({ id }, i) => medalFor(id, counts[i] ?? 0));
  const best = [...MEDALS].reverse().find((m) => medals.includes(m)) ?? null;
  return { medals, counts: TROPHIES.map((_, i) => counts[i] ?? 0), best, won: medals.filter(Boolean).length };
}

/** The ring around a person's picture: blue once they are verified, else their best medal. With neither it stays pale. */
export type Ring = Medal | "verified";
export const ringOf = (verified: unknown, medals?: (Medal | null)[]): Ring | undefined =>
  verified ? "verified" : [...MEDALS].reverse().find((m) => medals?.includes(m));

export function trophiesOf(mine: Record<TrophyId, number>, everyone: Tally | null, members: number): Trophy[] {
  return TROPHIES.map(({ id, takes }) => {
    const count = mine[id];
    const step = reached(takes, count);
    const as = step ? (everyone?.[id].filter((n) => reached(takes, n) >= step).length ?? 0) : 0;
    const share = as && members >= ENOUGH ? Math.min(100, Math.max(1, Math.round((as / members) * 100))) : null;
    return { id, count, medal: step ? MEDALS[step - 1] : null, share };
  });
}

/** What the next medal takes, or null at gold. */
export function nextMedal({ id, count }: Pick<Trophy, "id" | "count">): { medal: Medal; at: number } | null {
  const { takes } = TROPHIES.find((t) => t.id === id)!;
  const step = reached(takes, count);
  return step < takes.length ? { medal: MEDALS[step], at: takes[step] } : null;
}
