import vitals from "./vitals.json";

/** How people say they feel about the climate today, from worst to best. The number stored is the place in this list. */
export const FEELS = [
  { word: "Deep worry", colour: "#e5484d" },
  { word: "Worry", colour: "#f2884b" },
  { word: "Unsure", colour: "#f4c64f" },
  { word: "Hope", colour: "#86c96b" },
  { word: "High hope", colour: "#2fa66a" },
] as const;

export interface PulseView {
  /** 0 is deep worry and 100 is high hope. Null while nobody has said anything today. */
  score: number | null;
  /** How many people said how they feel today. Never who. */
  people: number;
  /** What the reader said today. */
  mine: number | null;
  /** The last day before today that anybody did, this past week. */
  before: { day: string; score: number } | null;
  /** Made up, for an empty preview. */
  example?: true;
}

/** The middle of everybody's answers, from 0 to 100. `counts[2]` is how many said the third word. */
export function scoreOf(counts: number[]): number | null {
  const people = counts.reduce((sum, n) => sum + n, 0);
  return people ? Math.round((counts.reduce((sum, n, feel) => sum + n * feel, 0) / people) * (100 / (FEELS.length - 1))) : null;
}

/** What the dial would say with one more answer. Only for the example, which is never saved. */
export function withMine(pulse: PulseView, feel: number): PulseView {
  const others = pulse.people - (pulse.mine === null ? 0 : 1);
  const part = 100 / (FEELS.length - 1);
  const sum = (pulse.score ?? 0) * pulse.people - (pulse.mine ?? 0) * part;
  return { ...pulse, mine: feel, people: others + 1, score: Math.round((sum + feel * part) / (others + 1)) };
}

/** The part of the dial a score falls in. */
export const feelOf = (score: number) => FEELS[Math.min(FEELS.length - 1, Math.floor(score / (100 / FEELS.length)))];

/** A day everywhere starts at the same moment, so nobody gets two. */
export const pulseDay = (at = new Date()) => at.toISOString().slice(0, 10);

/** A number about the planet, who measured it and when. `good` says whether the way it is going is good news. */
export interface Vital { name: string; value: string; unit: string; change: string; up: boolean; good: boolean; by: string; when: string; url: string }
export const VITALS: Vital[] = vitals.list;
