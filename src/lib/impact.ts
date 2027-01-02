/**
 * The impact tournament. A project gets in by proving a result it already has. Then people vote for their
 * favourite, because a kWh, a hedgehog and a square metre of reef cannot be put on one scale.
 * Leave a date, prize or sponsor empty until it is settled: the page then says nothing about it.
 */
export interface Tournament {
  id: string;
  name: string;
  /** When projects can enter and people can vote, as an ISO date. Null until the day is settled: it stays closed and the page says 2027. */
  opens: string | null;
  /** ISO dates. Both null means entries are open and the start is not set. */
  starts: string | null;
  ends: string | null;
  weeks: number;
  prizes: { name: string; amount: string; sponsor?: string }[];
  sponsors: { name: string; url: string }[];
}

export const TOURNAMENT: Tournament = {
  id: "first",
  name: "The first impact tournament",
  opens: null,
  starts: null,
  ends: null,
  weeks: 8,
  prizes: [],
  sponsors: [],
};

const DAY = 86_400_000;
const WEEK = 7 * DAY;

/** "soon" is closed: nothing can be entered and nobody can vote. */
export type Stage = "soon" | "open" | "running" | "over";
export function stageOf({ opens, starts, ends }: Pick<Tournament, "opens" | "starts" | "ends">, now = Date.now()): Stage {
  // Written this way round, a day that is missing or mistyped keeps it closed.
  if (!opens || !(now >= Date.parse(opens))) return "soon";
  if (!starts || !ends || now < Date.parse(starts)) return "open";
  return now < Date.parse(ends) ? "running" : "over";
}

/** What the clock says while it is closed: the year, or the days left on a calendar once there is a day. */
export function opensIn(opens: string | null, now = Date.now()): string {
  if (!opens || Number.isNaN(Date.parse(opens))) return "Opens 2027";
  const days = Math.round((new Date(opens).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  return days > 1 ? `Opens in ${days} days` : days === 1 ? "Opens tomorrow" : "Opens today";
}

/** Which week of it this is, from 1. */
export const weekOf = ({ starts, weeks }: Pick<Tournament, "starts" | "weeks">, now = Date.now()) =>
  starts ? Math.min(weeks, Math.max(1, Math.ceil((now - Date.parse(starts)) / WEEK))) : 1;

export interface Impact {
  id: string;
  name: string;
  unit: string;
  tone: string;
  /** What moves the number. */
  counts: string;
  /** What a stranger could check. */
  proof: string;
  /** Made up, to show the size and shape of a good answer. The page says so. */
  example: { number: number; unit: string; line: string };
}

export const IMPACTS: Impact[] = [
  { id: "carbon", name: "Carbon", unit: "kg of CO₂", tone: "#b9c6f0", counts: "Fuel, power or materials nobody had to burn or make.", proof: "Your sums, with the source of every factor.", example: { number: 1300, unit: "kg of CO₂", line: "900 car trips made by bike" } },
  { id: "energy", name: "Energy", unit: "kWh", tone: "#ffd36b", counts: "Power not used, or made by sun, wind or water.", proof: "Meter readings from before and after.", example: { number: 340, unit: "kWh", line: "Twelve homes used less" } },
  { id: "nature", name: "Land and sea", unit: "m²", tone: "#6fd68a", counts: "Ground planted, reef rebuilt, water given room again.", proof: "Dated photos from the same spot, or a satellite.", example: { number: 400, unit: "m²", line: "A bare streambank planted" } },
  { id: "wildlife", name: "Wildlife", unit: "animals", tone: "#ff9d76", counts: "Animals counted, protected or let through.", proof: "Recordings or pictures with a place and a date.", example: { number: 61, unit: "hedgehogs", line: "Used a new road crossing" } },
  { id: "water", name: "Water", unit: "litres", tone: "#5cc8f5", counts: "Leaks stopped, rain caught, water made safe.", proof: "Flow or meter readings, or a lab test.", example: { number: 48000, unit: "litres", line: "A school fixed its leaks" } },
  { id: "waste", name: "Waste", unit: "kg", tone: "#f7b267", counts: "Things repaired, shared or made into something else.", proof: "Weigh it, and photograph the scale.", example: { number: 210, unit: "kg", line: "Plastic turned into benches" } },
  { id: "people", name: "People", unit: "people", tone: "#f4b6cf", counts: "People who used it and now do something differently.", proof: "Use over time, and some of them saying what changed.", example: { number: 35, unit: "farmers", line: "Water only when soil is dry" } },
  { id: "data", name: "Open data", unit: "times used", tone: "#c9b6ff", counts: "Others using what you opened up, in real work.", proof: "Links to who used it, and for what.", example: { number: 4, unit: "councils", line: "Plan with the same heat map" } },
];
export const findImpact = (id: string) => IMPACTS.find((i) => i.id === id);

/** "At the moment": how old the result that gets you in may be. */
export const PROOF_DAYS = 90;

/** Where an entry's proof stands. Only "in" is public and takes votes. */
export type Check = "waiting" | "in" | "more";

export interface ImpactUpdate { value: number; proof: string; note: string | null; at: string }
export interface EntryView {
  id: string;
  project: { id: string; title: string; summary: string; emoji: string | null; topic: string; kind: string | null };
  owner: { name: string; address: string };
  impact: string;
  goal: string;
  start: number;
  /** The result that got it in: a link, and the day it was true. */
  proof: string;
  provenAt: string;
  check: Check;
  /** What was missing. Only its owner and admins get this. */
  checkNote: string | null;
  updates: ImpactUpdate[];
}

/** The vote. How each project is doing stays hidden until the end, so nobody votes for whoever is ahead. */
export interface VoteView { votes: number; mine: string | null; result: { id: string; votes: number }[] | null }

export const nowAt = (e: Pick<EntryView, "start" | "updates">) => e.updates[e.updates.length - 1]?.value ?? e.start;
export const moved = (e: Pick<EntryView, "start" | "updates">) => nowAt(e) - e.start;

/** Every week with proof is one mark further along the track. Which week counts, not how many posts were made in it. */
export function campsOf(updates: Pick<ImpactUpdate, "at">[], starts: string | null, weeks: number): number {
  if (!starts) return 0;
  const from = Date.parse(starts);
  const done = new Set(updates.map((u) => Math.floor((Date.parse(u.at) - from) / WEEK)).filter((w) => w >= 0 && w < weeks));
  return done.size;
}

/** "28 Dec". It is over in weeks, so the year says nothing. */
export const dayOf = (date: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const NUMBER = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
export const amount = (n: number) => NUMBER.format(n);
