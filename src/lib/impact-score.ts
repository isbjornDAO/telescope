import type { Fact } from "./open-projects";

/**
 * One score for numbers that cannot be compared: tonnes, people, sightings. Each is held against a goal for its own
 * kind. Reaching the goal earns the most that kind can earn, and every ten times smaller takes ten points off.
 * Changing something can earn 100, being used 80, and watching or measuring 60. The goals are ours, and the page says so.
 */
export const KINDS = {
  change: { name: "Changes something", top: 100 },
  use: { name: "Gets used", top: 80 },
  watch: { name: "Watches and measures", top: 60 },
} as const;
export type ScoreKind = keyof typeof KINDS;

export const GOALS = {
  co2: { kind: "change", goal: 1e9, name: "CO₂ saved", says: "1 million tonnes" },
  power: { kind: "change", goal: 1e9, name: "Clean or saved power", says: "1 billion kWh" },
  waste: { kind: "change", goal: 1e9, name: "Food and things saved", says: "1 million tonnes" },
  water: { kind: "change", goal: 1e9, name: "Water", says: "1 billion litres" },
  land: { kind: "change", goal: 1e10, name: "Land and sea protected", says: "1 million hectares" },
  planted: { kind: "change", goal: 1e9, name: "Living things planted", says: "1 billion" },
  animals: { kind: "change", goal: 1e7, name: "Animals helped", says: "10 million" },
  repairs: { kind: "change", goal: 1e8, name: "Things repaired", says: "100 million" },
  served: { kind: "change", goal: 1e8, name: "People given power or skills", says: "100 million" },
  people: { kind: "use", goal: 1e8, name: "People using it", says: "100 million" },
  downloads: { kind: "use", goal: 1e8, name: "Downloads", says: "100 million" },
  groups: { kind: "use", goal: 1e5, name: "Farms, schools and teams using it", says: "100,000" },
  devices: { kind: "use", goal: 1e7, name: "Devices at work", says: "10 million" },
  smart: { kind: "use", goal: 1e10, name: "Connected devices steered", says: "10 billion" },
  records: { kind: "watch", goal: 1e10, name: "Records and sightings", says: "10 billion" },
  places: { kind: "watch", goal: 1e7, name: "Places and firms watched", says: "10 million" },
  countries: { kind: "watch", goal: 200, name: "Countries covered", says: "200" },
  mapped: { kind: "watch", goal: 1.5e14, name: "Land and sea mapped", says: "all the land on Earth" },
} as const satisfies Record<string, { kind: ScoreKind; goal: number; name: string; says: string }>;
export type Measure = keyof typeof GOALS;

/** What a number earns, from 1 to 100, however old it is. The circles on the map use this. */
export function strengthOf(fact?: Pick<Fact, "n" | "of">): number | undefined {
  if (!fact || !(fact.n > 0)) return undefined;
  const { kind, goal } = GOALS[fact.of];
  const top = KINDS[kind].top;
  return Math.round(Math.min(top, Math.max(1, top - 10 * Math.log10(goal / fact.n))));
}

/** A number counts in the year it is from and the year after, so January is not an empty page. */
export const isFresh = (fact: Pick<Fact, "year"> | undefined, year: number) => Boolean(fact?.year && fact.year >= year - 1 && fact.year <= year);

/** This year's score. None without a number, or when its page gives no date or an older one. */
export const scoreOf = (fact: Fact | undefined, year: number) => (isFresh(fact, year) ? strengthOf(fact) : undefined);

export interface Ranked<T> { project: T; score: number; place: number }

/** This year's board, best first. Equal scores share a place. */
export function rankOf<T extends { title: string; fact?: Fact }>(projects: T[], year: number): Ranked<T>[] {
  const scored = projects.flatMap((project) => {
    const score = scoreOf(project.fact, year);
    return score === undefined ? [] : [{ project, score }];
  });
  scored.sort((a, b) => b.score - a.score || a.project.title.localeCompare(b.project.title));
  return scored.map((row) => ({ ...row, place: scored.findIndex((other) => other.score === row.score) + 1 }));
}

/** What a tournament result counts as here. */
export const MEASURE_OF_IMPACT: Record<string, Measure> = { carbon: "co2", energy: "power", nature: "land", wildlife: "animals", water: "water", waste: "waste", people: "people", data: "groups" };
