import { parseEther, type Address, type Hash } from "viem";
import { isLiveSite } from "@/lib/live-site";
import history from "./history.json";
import { ISBJORN } from "./config";
import type { MarketView, Price, Sale } from "./types";

/** Puppets sold on Salvor before Telescope had a shop, newest first. */
export const SOLD_ON_SALVOR: Sale[] = history.sales.map((s) => ({ id: s.id, price: parseEther(s.avax).toString(), at: s.day, tx: s.tx as Hash, on: "Salvor" }));

/** What is known without asking anybody. Shown until the market answers, and when it does not. */
export const BEFORE: MarketView = { open: false, usd: null, royalty: null, owners: [], ownerOf: [], listings: [], offers: [], sales: SOLD_ON_SALVOR, checkedAt: null };

/** Whether to offer a trade at all. While trading is off a preview still shows how it will work, and the live site has nothing to press. */
export const offersTrades = (view: MarketView) => view.open || !isLiveSite();

const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export const ownerOf = (view: MarketView, id: number): Address | null => view.owners[view.ownerOf[id - 1]] ?? null;
export const isMine = (view: MarketView, id: number, me: string | null) => same(ownerOf(view, id), me);
export const puppetsOf = (view: MarketView, who: string | null): number[] => {
  const at = view.owners.findIndex((o) => same(o, who));
  return at < 0 ? [] : view.ownerOf.flatMap((o, i) => (o === at ? [i + 1] : []));
};

/** The price a puppet is for sale at. */
export const listingOf = (view: MarketView, id: number): Price | null => view.listings.find((l) => l.id === id) ?? null;
/** Everything somebody could say yes to for this puppet, highest first. Nobody can take their own offer. */
export const offersFor = (view: MarketView, id: number): Price[] => view.offers.filter((o) => (o.id === id || o.id === null) && !same(o.maker, ownerOf(view, id)));
export const offersBy = (view: MarketView, who: string | null): Price[] => view.offers.filter((o) => same(o.maker, who));
export const lastSaleOf = (view: MarketView, id: number): Sale | null => view.sales.find((s) => s.id === id) ?? null;

/** The five numbers at the top of the shop. Null where there is nothing to say yet. */
export const numbersOf = (view: MarketView) => ({
  forSale: new Set(view.listings.map((l) => l.id)).size,
  from: view.listings[0] ?? null,
  topOffer: view.offers.find((o) => o.id === null) ?? null,
  lastSale: view.sales[0] ?? null,
  owners: view.owners.length || null,
});

/** Isbjorn by name, everybody else by the short form of their address. */
export const nameOfOwner = (who: string) => (same(who, ISBJORN) ? "Isbjorn" : `${who.slice(0, 6)}…${who.slice(-4)}`);
