import type { BuilderTopic } from "@/lib/world/builder-board";

/**
 * Collections: a set of pictures that one project makes, with a page of its own in the shop.
 * The puppets are the first. They have a market, so they live in lib/market and at /shop/puppets.
 */
export interface Piece {
  name: string;
  picture: string;
  /** Said under it up close, such as where and when a photo was taken. */
  from?: string;
}

/** The project behind it. */
export interface Maker {
  name: string;
  /** Its page here. */
  href?: string;
  topic: BuilderTopic;
  emoji?: string | null;
  logo?: string;
}

/** An admin looks at every collection before others see it. */
export const STANDINGS = ["waiting", "shown", "refused"] as const;
export type Standing = (typeof STANDINGS)[number];

/** What its card in the shop needs: the cover, its first pictures, and how many there are. */
export interface CollectionCard {
  slug: string;
  name: string;
  cover: string;
  by: Maker;
  few: string[];
  count: number;
  status: Standing;
  /** Made up, to fill an empty preview. */
  example?: true;
}

export interface Collection extends CollectionCard {
  line: string;
  pieces: Piece[];
  /** You made it. */
  yours: boolean;
  /** You decide whether others see it. */
  checks: boolean;
  /** Names exactly what you are looking at, so a yes cannot land on something that took its address in the meantime. Only for whoever checks. */
  seen?: string;
}

/** How many pictures a collection has. Three fill its card. */
export const PIECES = { least: 3, most: 60 };
export const NAME_MOST = 40;
export const LINE_MOST = 140;

/** Pages of the shop itself. */
const TAKEN = ["puppets", "new"];
/** The addresses to try for a name, best first: "reef-garden", then "reef-garden-2". */
export const slugsFor = (slug: string): string[] => [...(slug && !TAKEN.includes(slug) ? [slug] : []), ...Array.from({ length: 8 }, (_, i) => `${slug || "collection"}-${i + 2}`)];

export const cardOf = ({ slug, name, cover, by, pieces, status, example }: Omit<Collection, "few" | "count" | "yours" | "checks" | "seen">): CollectionCard => ({
  slug, name, cover, by, status, few: pieces.slice(0, 3).map((p) => p.picture), count: pieces.length, ...(example && { example }),
});

export const inPieces = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "item" : "items"}`;
