import { HIGHEST, LOWEST } from "@/lib/market/config";
import { avax, readPrice } from "@/lib/market/money";
import { nameOf } from "@/lib/market/puppets";
import { lastSaleOf, listingOf, nameOfOwner } from "@/lib/market/read";
import type { Progress, Step } from "@/lib/market/trade";
import type { MarketView, Price, Royalty } from "@/lib/market/types";

/** The sums and the sentences of a trade. No wallet and no React in here, so shop-trade.test.ts can check them. */

const DAY = 86_400;

/** What somebody asked for. Plain data, so it can be kept while the page loads again. */
export type Deed =
  | { do: "buy"; seen: Price }
  | { do: "sell"; ids: number[]; price: string; days: number }
  | { do: "offer"; id: number | null; price: string; days: number }
  | { do: "yes"; seen: Price; id: number }
  | { do: "down"; id: number }
  | { do: "back"; seen: Price }
  | { do: "all-down" }
  | { do: "money"; most?: string };

/* ── Prices ── */

/** What the price box shows after a key or a paste: digits, one point or comma, four decimals. Anything else is not typed at all. */
export function typing(next: string, had: string): string {
  const clean = next.replace(/[^\d.,]/g, "");
  return /^\d{0,7}([.,]\d{0,4})?$/.test(clean) ? clean : had;
}

/** Why a number that somebody typed cannot be a price. */
export function badPrice(typed: string): string | null {
  const n = Number(typed.replace(",", "."));
  if (!n || readPrice(typed)) return null;
  return n < 1 ? `The lowest price is ${avax(LOWEST)}.` : `The highest price is ${avax(HIGHEST)}.`;
}

/** What is left for the seller. */
export const getsOf = (price: bigint, { bps }: Royalty) => price - (price * BigInt(bps)) / BigInt(10_000);

const underHalf = (price: bigint, of: string) => price * BigInt(2) < BigInt(of);

/** A price to sell for that looks like a slip of the finger. */
export function oddPrice(view: MarketView, ids: number[], price: bigint): string | null {
  const cheapest = view.listings.find((l) => l.id !== null && !ids.includes(l.id));
  if (cheapest && underHalf(price, cheapest.price)) return `That is less than half of the cheapest one, ${avax(cheapest.price)}.`;
  const sale = (ids.length === 1 && lastSaleOf(view, ids[0])) || view.sales[0];
  return sale && underHalf(price, sale.price) ? `That is less than half of the last sale, ${avax(sale.price)}.` : null;
}

/** An offer that costs more than buying. */
export function oddOffer(view: MarketView, id: number | null, price: bigint): string | null {
  const asked = id === null ? view.listings[0] : listingOf(view, id);
  if (!asked || price < BigInt(asked.price)) return null;
  return id === null ? `The cheapest puppet costs ${avax(asked.price)} right now.` : `You can buy it for ${avax(asked.price)} right now.`;
}

/** Whether an old price has to come down before the new one, because it could still be paid for less, or for longer. That is the one change that costs a fee. */
export const undercut = (view: MarketView, ids: number[], price: bigint, days: number, now = Date.now()) =>
  view.listings.some((l) => l.id !== null && ids.includes(l.id) && (BigInt(l.price) < price || (BigInt(l.price) === price && l.endsAt > now / 1000 + days * DAY)));

/* ── Words ── */

/** "7 January", and the hour as well when it is nearly over. */
export function until(endsAt: number, now = Date.now()): string {
  const at = new Date(endsAt * 1000);
  const day = at.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return endsAt - now / 1000 < 2 * DAY ? `${day}, ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : day;
}

const many = (n: number, one: string, more: string) => (n === 1 ? one : more);

/** One question for the wallet, as a step on the list. */
export function stepOf({ ask, wei, count = 1 }: Step): string {
  switch (ask) {
    case "buy": return `Pay ${avax(wei ?? "0")}`;
    case "aside": return `Set ${avax(wei ?? "0")} aside`;
    case "allow": return "Allow the swap";
    case "allow-all": return "Allow the swaps";
    case "offer": return "Make the offer";
    case "price": return many(count, "Set the price", `Set ${count} prices`);
    case "down": return many(count, "Take the old price down", "Take the old prices down");
    case "all-down": return "Take everything down";
    case "yes": return "Say yes";
    case "back": return "Turn it into plain AVAX";
  }
}

/** Where it is right now. */
export const nowOf = ({ turn, late }: Progress): string =>
  turn === "wallet" ? "Confirm it in your wallet." : turn === "network" ? "Choose Avalanche in your wallet." : turn === "chain" ? (late ? "Still on its way. It goes on by itself, also when you close this." : "On its way…") : "One moment…";

/** How it ended. */
export function endOf(deed: Deed, gets?: string): string {
  switch (deed.do) {
    case "buy": return `${nameOf(deed.seen.id ?? 0)} is yours.`;
    case "sell": return deed.ids.length === 1 ? `${nameOf(deed.ids[0])} is for sale for ${avax(deed.price)}.` : `${deed.ids.length} puppets are for sale for ${avax(deed.price)} each.`;
    case "offer": return `Your offer of ${avax(deed.price)} is out.`;
    case "yes": return `You got ${avax(gets ?? "0")}. ${nameOf(deed.id)} went to ${nameOfOwner(deed.seen.maker)}.`;
    case "down": return `${nameOf(deed.id)} is not for sale any more.`;
    case "back": return "Your offer is taken back.";
    case "all-down": return "Everything is taken down.";
    case "money": return `${avax(gets ?? "0")} is plain AVAX again.`;
  }
}
