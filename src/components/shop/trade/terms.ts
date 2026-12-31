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
  | { do: "old-down" }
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

/* ── The shop right after ── */

const sameWho = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Puppet `id` with its new owner. Left alone while nobody knows who has what. */
function moved(view: MarketView, id: number, to: string): MarketView {
  if (view.ownerOf.length < id || sameWho(view.owners[view.ownerOf[id - 1]], to)) return view;
  const known = view.owners.findIndex((who) => sameWho(who, to));
  const owners = known < 0 ? [...view.owners, to as Price["maker"]] : view.owners;
  const ownerOf = view.ownerOf.slice();
  ownerOf[id - 1] = known < 0 ? owners.length - 1 : known;
  return { ...view, owners, ownerOf };
}

/** Without the prices and offers by these names. */
function without(view: MarketView, gone: string[]): MarketView {
  const [listings, offers] = [view.listings, view.offers].map((all) => all.filter((p) => !gone.includes(p.hash)));
  return listings.length === view.listings.length && offers.length === view.offers.length ? view : { ...view, listings, offers };
}

/** With the new ones, in the order the shop keeps: prices cheapest first, offers highest first. */
function withNew(view: MarketView, prices: Price[]): MarketView {
  const fresh = prices.filter((p) => ![...view.listings, ...view.offers].some((had) => had.hash === p.hash));
  if (!fresh.length) return view;
  const up = (a: Price, b: Price) => (a.price === b.price ? 0 : BigInt(a.price) < BigInt(b.price) ? -1 : 1);
  return {
    ...view,
    listings: [...view.listings, ...fresh.filter((p) => p.kind === "listing")].sort(up),
    offers: [...view.offers, ...fresh.filter((p) => p.kind === "offer")].sort((a, b) => up(b, a)),
  };
}

/**
 * What a finished trade changes in the shop, as far as the trade itself tells.
 * The page shows that at once, because the shop can take a few seconds to hear
 * of it. `was` is the shop at that moment. The change gives back the very same
 * view once there is nothing left for it to do: then the shop has heard.
 */
export function changeOf(was: MarketView, deed: Deed, me: string, prices: Price[] = []): (view: MarketView) => MarketView {
  const priced = (id: number) => was.listings.filter((p) => p.id === id).map((p) => p.hash);
  switch (deed.do) {
    case "buy": {
      const id = deed.seen.id ?? 0;
      const gone = [deed.seen.hash, ...priced(id)];
      return (view) => without(moved(view, id, me), gone);
    }
    case "yes": {
      const gone = [deed.seen.hash, ...priced(deed.id)];
      return (view) => without(moved(view, deed.id, deed.seen.maker), gone);
    }
    case "sell": {
      // What would have undercut the new price came down before it.
      const ends = prices[0]?.endsAt ?? 0;
      const gone = prices.length ? was.listings.filter((p) => p.id !== null && deed.ids.includes(p.id) && (BigInt(p.price) < BigInt(deed.price) || (p.price === deed.price && p.endsAt > ends))).map((p) => p.hash) : [];
      return (view) => withNew(without(view, gone), prices);
    }
    case "offer": return (view) => withNew(view, prices);
    case "down": {
      const gone = priced(deed.id);
      return (view) => without(view, gone);
    }
    case "back": return (view) => without(view, [deed.seen.hash]);
    case "all-down": {
      const gone = [...was.listings, ...was.offers].filter((p) => sameWho(p.maker, me)).map((p) => p.hash);
      return (view) => without(view, gone);
    }
    case "old-down":
    case "money": return (view) => view;
  }
}

/* ── Words ── */

/** What somebody signed that is not in the shop any more, in a few words: "2 old prices and 1 old offer". */
export function oldOf(old: Price[]): string {
  const prices = old.filter((o) => o.kind === "listing").length;
  const said = (n: number, one: string) => `${n} old ${one}${n === 1 ? "" : "s"}`;
  return [prices && said(prices, "price"), old.length - prices && said(old.length - prices, "offer")].filter(Boolean).join(" and ");
}

/** "7 January", and the hour as well when it is nearly over. */
export function until(endsAt: number, now = Date.now()): string {
  const at = new Date(endsAt * 1000);
  const day = at.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return endsAt - now / 1000 < 2 * DAY ? `${day}, ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : day;
}

const many = (n: number, one: string, more: string) => (n === 1 ? one : more);

/** One question for the wallet, as a step on the list. */
export function stepOf({ ask, wei, count = 1, offers = 0 }: Step): string {
  switch (ask) {
    case "buy": return `Pay ${avax(wei ?? "0")}`;
    case "aside": return `Set ${avax(wei ?? "0")} aside`;
    case "allow": return "Allow the swap";
    case "allow-all": return "Allow the swaps";
    case "offer": return "Make the offer";
    case "price": return many(count, "Set the price", `Set ${count} prices`);
    case "down": return offers === count ? many(count, "Take the old offer back", "Take the old offers back") : offers ? "Take the old prices and offers down" : many(count, "Take the old price down", "Take the old prices down");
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
    case "old-down": return "What was old is taken down.";
    case "all-down": return "Everything is taken down.";
    case "money": return `${avax(gets ?? "0")} is plain AVAX again.`;
  }
}
