import type { Address, Hash } from "viem";

/** A listing is a puppet for sale. An offer is money for a puppet. */
export type Kind = "listing" | "offer";

/** One price that stands right now: the seller has the puppet, or the buyer has the money. */
export interface Price {
  /** Names the signed order behind it. */
  hash: Hash;
  kind: Kind;
  /** Which puppet. Null for an offer on any puppet. */
  id: number | null;
  /** Who is selling, or who is offering. */
  maker: Address;
  /** What the buyer pays in all, in wei. Text, because it does not fit a number. */
  price: string;
  /** Unix seconds. */
  endsAt: number;
}

export interface Sale {
  id: number;
  price: string;
  /** ISO date, or date and time when it is known. */
  at: string;
  /** The payment on the chain. Null when nobody told us which one it was. */
  tx: Hash | null;
  on: "Telescope" | "Salvor";
}

/** The part of a sale that goes to Isbjorn, as the puppets' own contract says. */
export interface Royalty {
  to: Address;
  /** Hundredths of a percent: 600 is 6%. */
  bps: number;
}

/** Everything the shop shows about puppets, from GET /api/market. */
export interface MarketView {
  /** Whether people can trade yet. While it is false everything shows and nothing can be signed. */
  open: boolean;
  /** US dollars for one AVAX. Null when the price feed is silent or old. */
  usd: number | null;
  royalty: Royalty | null;
  /** Every wallet that owns a puppet. */
  owners: Address[];
  /** Who owns each puppet, as a place in `owners`. The first is puppet 1. Empty when the chain did not answer. */
  ownerOf: number[];
  /** Cheapest first. */
  listings: Price[];
  /** Highest first. */
  offers: Price[];
  /** Newest first: sales here, then the ones on Salvor before the shop opened. */
  sales: Sale[];
  /** When the chain was read. Null when it did not answer. */
  checkedAt: string | null;
}
