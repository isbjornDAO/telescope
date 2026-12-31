import { countOf, IDS, traitOf, TRAITS, type Picked, type Trait } from "@/lib/market/puppets";
import type { MarketView, Price, Sale } from "@/lib/market/types";

/** Which puppets the shop shows, in what order, and how the address bar says it. */

export const SHOWS = ["all", "sale", "yours", "sold"] as const;
export type Show = (typeof SHOWS)[number];

export const SORTS = ["low", "high", "number"] as const;
export type Sort = (typeof SORTS)[number];

/** How many cards or sales show before "Show more". It fills rows of two, three, five and six. */
export const AT_FIRST = 30;

/** They fill the shop window until three puppets are for sale. */
const SHOWPIECES = [2, 64, 633];

/** The colour behind each puppet, taken from its picture. It shows until the picture is there. */
const GROUNDS: Record<string, string> = {
  Grey: "#babdbf", "Dark Red": "#734041", "Dark Purple": "#656467", "Ferdy Orange": "#b56856", "Bear Blue": "#629df7",
  "Dark Brown": "#514542", Blue: "#43657c", "Ly Purple": "#5f4a81", Brown: "#957b75", "Prometheus Pink": "#ec8798",
  "Dark Blue": "#30466f", "Jarry Green": "#ade4c2", "Avax Red": "#e84244", "Darkest Blue": "#09171d", "Dark Green": "#495b52",
};
export const groundOf = (id: number) => GROUNDS[traitOf(id, "Background")];

/** The price of every puppet that is for sale, cheapest first. */
export function pricesOf(view: MarketView): Map<number, Price> {
  const prices = new Map<number, Price>();
  for (const l of view.listings) if (l.id !== null && !prices.has(l.id)) prices.set(l.id, l);
  return prices;
}

/** The last time each puppet was sold, newest first. */
export function lastSales(view: MarketView): Map<number, Sale> {
  const sales = new Map<number, Sale>();
  for (const s of view.sales) if (!sales.has(s.id)) sales.set(s.id, s);
  return sales;
}

/** The three in the shop window: the cheapest ones for sale, then ones worth stopping for. */
export const inTheWindow = (prices: Map<number, Price>): number[] =>
  Array.from(new Set([...Array.from(prices.keys()).slice(0, 3), ...SHOWPIECES])).slice(0, 3);

/** Those for sale by price, then everybody else by number. */
export function inOrder(ids: number[], prices: Map<number, Price>, sort: Sort): number[] {
  if (sort === "number" || !prices.size) return ids;
  const wanted = new Set(ids);
  const priced = Array.from(prices.keys()).filter((id) => wanted.has(id));
  return [...(sort === "high" ? priced.reverse() : priced), ...ids.filter((id) => !prices.has(id))];
}

/** The puppets left and right of one, around the list and back. One that is not in the list has its numbers beside it. */
export function beside(id: number, list: number[]): [number, number] {
  const row = list.includes(id) ? list : IDS;
  const at = row.indexOf(id);
  return [row[(at - 1 + row.length) % row.length], row[(at + 1) % row.length]];
}

/** What a puppet is made of, rarest first, with how many of the 1,000 share it. */
export const madeOf = (id: number) =>
  TRAITS.map((trait) => ({ trait, value: traitOf(id, trait), count: countOf(trait, traitOf(id, trait)) })).sort((a, b) => a.count - b.count);

/** `?hat=Ushanka`. Anything that is not a real trait is ignored. */
export const askFor = (trait: Trait) => trait.toLowerCase();
export function pickedIn(ask: URLSearchParams): Picked {
  const picked: Picked = {};
  for (const trait of TRAITS) {
    const value = ask.get(askFor(trait));
    if (value && countOf(trait, value)) picked[trait] = value;
  }
  return picked;
}

/** One of a list, or the first when the address says something else. */
export const oneOf = <T extends string>(all: readonly T[], said: string | null): T => all.find((x) => x === said) ?? all[0];

/** The shop's address with some of it changed. Null takes a part out. */
export function addressWith(search: string, changes: Record<string, string | number | null>): string {
  const next = new URLSearchParams(search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === "") next.delete(key);
    else next.set(key, String(value));
  }
  const ask = next.toString();
  return ask ? `/shop?${ask}` : "/shop";
}

/** "14 Aug 2026", the same day for everybody. */
export const dayOf = (at: string) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
