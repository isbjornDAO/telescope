/**
 * The impact tournament. A project gets in by proving a result it already has. Then people vote for their
 * favourite, because a kWh, a hedgehog and a square metre of reef cannot be put on one scale.
 * Leave a date, prize or sponsor empty until it is settled: the page then says nothing about it.
 */
export interface Tournament {
  id: string;
  name: string;
  /** ISO dates. Both null means sign-ups are open and the start is not set. */
  starts: string | null;
  ends: string | null;
  weeks: number;
  prizes: { name: string; amount: string; sponsor?: string }[];
  sponsors: { name: string; url: string }[];
}

export const TOURNAMENT: Tournament = {
  id: "first",
  name: "The first impact tournament",
  starts: null,
  ends: null,
  weeks: 8,
  prizes: [],
  sponsors: [],
};

export type Stage = "open" | "running" | "over";
export const stageOf = ({ starts, ends }: Pick<Tournament, "starts" | "ends">, now = Date.now()): Stage =>
  !starts || !ends || now < Date.parse(starts) ? "open" : now < Date.parse(ends) ? "running" : "over";

export interface Impact {
  id: string;
  name: string;
  unit: string;
  tone: string;
  /** What moves the number. */
  counts: string;
  /** What a stranger could check. */
  proof: string;
  /** Made up, to show the size and shape of a good answer. */
  example: string;
}

export const IMPACTS: Impact[] = [
  { id: "carbon", name: "Carbon kept out of the air", unit: "kg of CO₂", tone: "#b9c6f0", counts: "Fuel, power or materials nobody had to burn or make.", proof: "Your sums, with the source of every factor.", example: "A bike library replaced 900 car trips: 1,300 kg." },
  { id: "energy", name: "Energy saved or made clean", unit: "kWh", tone: "#ffd36b", counts: "Power not used, or made by sun, wind or water.", proof: "Meter readings from before and after.", example: "Twelve homes used 340 kWh less." },
  { id: "nature", name: "Land and sea restored", unit: "m²", tone: "#6fd68a", counts: "Ground planted, reef rebuilt, water given room again.", proof: "Dated photos from the same spot, or a satellite.", example: "400 m² of streambank planted, 90% alive in week eight." },
  { id: "wildlife", name: "Wildlife helped", unit: "animals", tone: "#ff9d76", counts: "Animals counted, protected or let through.", proof: "Recordings or pictures with a place and a date.", example: "A road crossing used by 61 hedgehogs." },
  { id: "water", name: "Water saved or cleaned", unit: "litres", tone: "#5cc8f5", counts: "Leaks stopped, rain caught, water made safe.", proof: "Flow or meter readings, or a lab test.", example: "A leak finder saved a school 48,000 litres." },
  { id: "waste", name: "Waste kept in use", unit: "kg", tone: "#f7b267", counts: "Things repaired, shared or made into something else.", proof: "Weigh it, and photograph the scale.", example: "210 kg of plastic turned into benches." },
  { id: "people", name: "People who changed something", unit: "people", tone: "#f4b6cf", counts: "People who used it and now do something differently.", proof: "Use over time, and some of them saying what changed.", example: "35 farmers now water by soil sensor." },
  { id: "data", name: "Open data and tools put to use", unit: "times used", tone: "#c9b6ff", counts: "Others using what you opened up, in real work.", proof: "Links to who used it, and for what.", example: "Four councils plan with the heat map." },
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

/** Every week with proof is one camp higher on the climb. Which week counts, not how many posts were made in it. */
export function campsOf(updates: Pick<ImpactUpdate, "at">[], starts: string | null, weeks: number): number {
  if (!starts) return 0;
  const from = Date.parse(starts);
  const done = new Set(updates.map((u) => Math.floor((Date.parse(u.at) - from) / (7 * 86_400_000))).filter((w) => w >= 0 && w < weeks));
  return done.size;
}

const NUMBER = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
export const amount = (n: number) => NUMBER.format(n);
