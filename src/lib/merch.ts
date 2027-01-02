import { voteTarget } from "@/lib/project-votes";

/** Something you can wear or hold. All of it is a design: nothing has been made, and nothing here can be bought yet. */
export interface Merch {
  id: string;
  name: string;
  line: string;
  /** How it would be made. */
  made: string;
  picture: string;
  /** The price we plan, in New Zealand dollars. Null until a maker has given us one. */
  nzd: number | null;
  /** What it will take in coins. Null for the same reason. */
  coins: number | null;
}

/** In the order they stand on the page: what we have makers' prices for comes first. */
export const MERCH: Merch[] = [
  { id: "tee", name: "Telescope T-shirt", line: "The bear and its telescope, under a few stars.", made: "Printed in New Zealand when somebody orders, so none is left over.", picture: "/shop/merch/tee.webp", nzd: 45, coins: 200 },
  { id: "hoodie", name: "Iggy hoodie", line: "Iggy peeks out from the front.", made: "Printed in New Zealand when somebody orders, so none is left over.", picture: "/shop/merch/hoodie.webp", nzd: 85, coins: 350 },
  { id: "stickers", name: "Iggy stickers", line: "Three in a pack, each cut to its shape.", made: "Made in New Zealand with water-based ink.", picture: "/shop/merch/stickers.webp", nzd: 8, coins: 30 },
  { id: "plush", name: "Iggy soft toy", line: "Iggy to sit beside you, headband and all.", made: "We are still looking for a maker.", picture: "/shop/merch/plush.webp", nzd: null, coins: null },
  { id: "mug", name: "Iggy mug", line: "For long nights at the telescope.", made: "We are still looking for a maker.", picture: "/shop/merch/mug.webp", nzd: null, coins: null },
  { id: "beanie", name: "Telescope beanie", line: "Warm enough for an Arctic night.", made: "We are still looking for a maker.", picture: "/shop/merch/beanie.webp", nzd: null, coins: null },
];

/** The one on the big picture at the top. */
export const STAR = MERCH.find((m) => m.id === "plush")!;

/** What people want is counted like a vote for a project. */
export const merchTarget = (id: string) => voteTarget(id, "merch");

export const plannedPrice = ({ nzd }: Pick<Merch, "nzd">) => (nzd === null ? "Price to come" : `About NZ$${nzd}`);

/** How far somebody's coins go towards it, from 0 to 100. */
export const towards = (coins: number | null, price: number) => Math.min(100, Math.round((100 * (coins ?? 0)) / price));
