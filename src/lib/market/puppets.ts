import data from "./puppets.json";
import { SUPPLY } from "./config";

/** What makes puppets differ, from public/puppets/metadata. Every body and head is the same, so those are left out. */
export const TRAITS = ["Background", "Shirt", "Hat", "Item", "Emote"] as const;
export type Trait = (typeof TRAITS)[number];
export type Picked = Partial<Record<Trait, string>>;

export const IDS = Array.from({ length: SUPPLY }, (_, i) => i + 1);
export const isPuppet = (id: number) => Number.isInteger(id) && id >= 1 && id <= SUPPLY;
export const nameOf = (id: number) => `Puppet #${id}`;
export const pictureOf = (id: number) => `/puppets/images/${id}.png`;

export const traitOf = (id: number, trait: Trait): string => data.traits[trait][data.puppets[id - 1][TRAITS.indexOf(trait)]];

/** How many of the 1,000 have it. */
const counts = new Map<string, number>();
for (const id of IDS) for (const t of TRAITS) counts.set(`${t}/${traitOf(id, t)}`, (counts.get(`${t}/${traitOf(id, t)}`) ?? 0) + 1);
export const countOf = (trait: Trait, value: string) => counts.get(`${trait}/${value}`) ?? 0;

/** The values of one trait, rarest first. */
export const valuesOf = (trait: Trait) => [...data.traits[trait]].sort((a, b) => countOf(trait, a) - countOf(trait, b) || a.localeCompare(b));

/** Puppets that match what was typed (a number, or words from their traits) and every trait picked. */
export function findPuppets(typed: string, picked: Picked = {}): number[] {
  const words = typed.toLowerCase().replace(/^\s*(puppet\s*)?#?/, "").trim();
  const wanted = Object.entries(picked).filter(([, v]) => v) as [Trait, string][];
  return IDS.filter((id) => {
    if (!wanted.every(([t, v]) => traitOf(id, t) === v)) return false;
    if (!words) return true;
    if (/^\d+$/.test(words)) return String(id).startsWith(words);
    return TRAITS.some((t) => traitOf(id, t).toLowerCase().includes(words));
  });
}
