import { orderToJson, type OrderWithCounterJson } from "@opensea/seaport-js";
import { getAddress, isAddress, isAddressEqual, type Address, type Hash } from "viem";
import { serverFeatures } from "@/env";
import { WorldError } from "@/lib/world/errors";
import * as chain from "./chain";
import { AT_ONCE } from "./config";
import { avax } from "./money";
import { readOrder, type ReadOrder } from "./orders";
import { BEFORE, SOLD_ON_SALVOR } from "./read";
import * as store from "./store";
import type { MarketView, Price, Royalty, Sale } from "./types";

/**
 * Which prices stand, taking new ones, and writing down what was paid. The
 * chain has the last word. The database only remembers what people signed, and
 * nothing a browser says is believed.
 */

const SECOND = 1_000;
const MOST_SALES = 60;
/** More than this and nobody can keep an eye on what they signed. */
const MOST_OFFERS = 50;
const MOST_PRICES = 5;
/** Nobody has to sign in to leave a price here, so a script has to hit a wall somewhere. Offers are free to make, so they hit one of their own. */
const FULL = { listing: 3_000, offer: 1_000 } as const;
const HASH = /^0x[0-9a-f]{64}$/i;

const unsure = () => new WorldError("Prices cannot be checked right now. Try again in a minute.", 503);

/** Null when it fails or takes too long, so one silent part never takes the shop down with it. */
async function orNull<T>(work: Promise<T>, patience = 9 * SECOND): Promise<T | null> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<null>((done) => (timer = setTimeout(() => done(null), patience)));
  try {
    return await Promise.race([work, late]);
  } catch (error) {
    // The short version, because the long one can have the address of our own node in it.
    const { shortMessage, message } = error as { shortMessage?: string; message?: string };
    console.error("The shop is missing a part:", shortMessage ?? message ?? error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The same for somebody who waits for a yes or a no. Silence is neither, and they are told so. */
async function orUnsure<T>(work: Promise<T>): Promise<T> {
  const answer = await orNull(work.then((value) => ({ value })));
  if (!answer) throw unsure();
  return answer.value;
}

/** Lets only so many in at a time, so nobody can use the shop to flood the chain. */
function few<A, T>(most: number, work: (a: A) => Promise<T>) {
  let inside = 0;
  return async (a: A): Promise<T> => {
    if (inside >= most) throw new WorldError("The shop is busy. Try again in a moment.", 429);
    inside++;
    try {
      return await work(a);
    } finally {
      inside--;
    }
  };
}

const priceOf = ({ hash, kind, id, maker, price, endsAt }: ReadOrder): Price => ({ hash, kind, id, maker: getAddress(maker), price, endsAt });

/** Kept orders, read again as strictly as on the day they came. One that would be refused today is left out. */
const readAgain = (rows: { hash: string; order: unknown }[], royalty: Royalty, now: number): ReadOrder[] =>
  rows.flatMap((row) => {
    try {
      const order = readOrder(row.order, royalty, now);
      return order.hash === row.hash ? [order] : [];
    } catch {
      return [];
    }
  });

/** What was read before, under the same royalty. An order cannot change: its name is a hash of all of it. */
const known = new Map<Hash, ReadOrder>();
let knownFor = "";

/** Every open order. */
async function shelf(royalty: Royalty, now: number): Promise<ReadOrder[]> {
  const names = await store.openNames();
  if (knownFor !== `${royalty.to} ${royalty.bps}` || known.size > 5_000) known.clear();
  knownFor = `${royalty.to} ${royalty.bps}`;
  const fresh = names.filter((name) => !known.has(name));
  if (fresh.length) for (const o of readAgain(await store.ordersNamed(fresh), royalty, now)) known.set(o.hash, o);
  return names.flatMap((name) => known.get(name) ?? []);
}

/** The prices that stand, and when the chain said so. Closes the ones that turn out to be over. */
async function standing(orders: ReadOrder[]) {
  const answers = await Promise.all(orders.map((o) => orNull(chain.standing(o))));
  for (const over of ["sold", "cancelled"] as const) {
    const names = orders.filter((_, i) => answers[i]?.value.over === over).map((o) => o.hash);
    // Nobody waits for this, and the next visitor tries it again.
    if (names.length) void orNull(store.close(names, over));
  }
  return { prices: orders.filter((_, i) => answers[i] && !answers[i]!.value.why).map(priceOf), at: Math.max(0, ...answers.map((a) => a?.at ?? 0)) };
}

const cheapestFirst = (a: { price: string }, b: { price: string }) => (a.price === b.price ? 0 : BigInt(a.price) < BigInt(b.price) ? -1 : 1);

async function look(): Promise<MarketView> {
  const royalty = orNull(chain.royalty());
  const sold = orNull(store.sales(MOST_SALES), 4 * SECOND);
  const orders = Promise.all([royalty, orNull(chain.now())]).then(([asks, now]) => (asks?.value ? orNull(shelf(asks.value, now ?? Date.now()), 4 * SECOND) : null));
  const [asks, usd, sales, stand, puppets] = await Promise.all([
    royalty,
    orNull(chain.dollars()),
    sold,
    orders.then((all) => standing(all ?? [])),
    // A puppet that was sold a moment ago has a new owner. A node can hear of it a block late.
    sold.then((s) => orNull(chain.owners((s?.[0]?.closedAt?.getTime() ?? 0) + 2 * SECOND))),
  ]);
  const owners = Array.from(new Set((puppets?.value ?? []).filter((who): who is Address => !!who)));
  const place = new Map(owners.map((who, i) => [who, i]));
  const heard = Math.max(stand.at, puppets?.at ?? 0);
  return {
    open: serverFeatures().marketOpen,
    usd: usd?.value ?? null,
    royalty: asks?.value ?? null,
    owners,
    ownerOf: (puppets?.value ?? []).map((who) => (who ? place.get(who)! : -1)),
    listings: stand.prices.filter((p) => p.kind === "listing").sort(cheapestFirst),
    offers: stand.prices.filter((p) => p.kind === "offer").sort((a, b) => cheapestFirst(b, a)),
    sales: [...(sales ?? []).flatMap((s): Sale[] => (s.tokenId && s.closedAt ? [{ id: s.tokenId, price: s.price, at: s.closedAt.toISOString(), tx: s.txHash as Hash | null, on: "Telescope" }] : [])), ...SOLD_ON_SALVOR],
    checkedAt: Date.now() - heard < 90 * SECOND ? new Date(heard).toISOString() : null,
  };
}

let shown: { at: number; view: Promise<MarketView> } | null = null;

/** Everything the shop shows, worked out at most once a second however many people look. Never throws: a part that does not answer is missing. */
export function marketView(): Promise<MarketView> {
  if (!shown || Date.now() - shown.at >= SECOND) shown = { at: Date.now(), view: look().catch((error) => (console.error("The shop could not be shown:", error), BEFORE)) };
  return shown.view;
}

/** Refuses when somebody would have more prices out than they can keep an eye on, or the shop more than it can check. */
async function room(orders: ReadOrder[], theirs: { hash: string; kind: string; tokenId: number | null; maker: string }[]) {
  const fresh = orders.filter((o) => !theirs.some((k) => k.hash === o.hash));
  const all = [...theirs.map((k) => ({ kind: k.kind, id: k.tokenId, maker: k.maker as Address })), ...fresh];
  for (const o of fresh) {
    const alike = all.filter((x) => x.kind === o.kind && isAddressEqual(x.maker, o.maker) && (o.kind === "offer" || x.id === o.id)).length;
    if (o.kind === "offer" && alike > MOST_OFFERS) throw new WorldError(`${MOST_OFFERS} offers at a time is the most. Take some down first.`);
    if (o.kind === "listing" && alike > MOST_PRICES) throw new WorldError(`Puppet #${o.id} has ${MOST_PRICES} prices already. Take them down first.`);
  }
  for (const kind of ["listing", "offer"] as const) {
    if (!fresh.some((o) => o.kind === kind) || (await orUnsure(store.countOpen(kind))) < FULL[kind]) continue;
    console.error(`The shop is full: ${FULL[kind]} open ${kind}s.`);
    throw new WorldError("The shop is full right now. Try again later.", 503);
  }
}

/** Refuses what the chain would not let anybody pay at this moment, and a price that could not be had because an older one is lower. */
async function mustStand(orders: ReadOrder[], lower: ReadOrder[]) {
  const ask = async (o: ReadOrder) => {
    const answer = await orUnsure(chain.standing(o, Date.now()));
    if (!answer || Date.now() - answer.at > 10 * SECOND) throw unsure();
    return answer.value.why;
  };
  const [no, old] = await Promise.all([Promise.all(orders.map(ask)), Promise.all(lower.map(ask))]);
  const why = no.find((w) => w);
  if (why) throw new WorldError(why);
  const still = lower.find((_, i) => !old[i]);
  if (still) throw new WorldError(`Puppet #${still.id} is still for sale at ${avax(still.price)}. Take that down first.`);
}

async function royaltyNow(): Promise<Royalty> {
  const royalty = await orUnsure(chain.royalty());
  if (!royalty?.value) throw unsure();
  return royalty.value;
}

/** Takes signed prices in: all of them, or none. */
export const takeOrders = few(8, async (raw: unknown): Promise<Price[]> => {
  if (!serverFeatures().marketOpen) throw new WorldError("Trading opens soon.", 403);
  const given = (raw as { orders?: unknown } | null)?.orders;
  if (!Array.isArray(given) || !given.length) throw new WorldError("That is not an order.");
  if (given.length > AT_ONCE) throw new WorldError(`${AT_ONCE} at once is the most.`);
  const [royalty, now] = await Promise.all([royaltyNow(), orUnsure(chain.now())]);
  const orders = Array.from(new Map(given.map((o) => readOrder(o, royalty, now)).map((o) => [o.hash, o] as const)).values());

  const theirs = await orUnsure(store.openOrdersOf(orders.map((o) => o.maker)));
  await room(orders, theirs);
  // Whoever buys would pay the lower price, whatever the new one says.
  const undercuts = (k: ReadOrder) => orders.some((o) => k.kind === "listing" && o.kind === "listing" && k.id === o.id && isAddressEqual(k.maker, o.maker) && BigInt(k.price) < BigInt(o.price));
  const lower = readAgain(theirs.filter((k) => orders.some((o) => o.id === k.tokenId)), royalty, now).filter(undercuts).sort(cheapestFirst);
  await mustStand(orders, lower);
  const fake = await orUnsure(chain.unsigned(orders));
  if (fake) throw new WorldError(`${fake.id ? `The price for Puppet #${fake.id}` : "That offer"} was not confirmed by the wallet it names.`);

  await store.keep(orders);
  shown = null;
  return orders.map(priceOf);
});

/** A signed order, for somebody who wants to pay it or take it down. Only while it stands. */
export async function openOrder(hash: string): Promise<OrderWithCounterJson> {
  const gone = new WorldError("That price is gone.", 404);
  if (!HASH.test(hash)) throw gone;
  const [row, royalty, now] = await Promise.all([orUnsure(store.openOrder(hash.toLowerCase() as Hash)), royaltyNow(), orUnsure(chain.now())]);
  const [order] = row ? readAgain([row], royalty, now) : [];
  if (!order) throw gone;
  const answer = await orUnsure(chain.standing(order, Date.now() - 5 * SECOND));
  if (!answer) throw unsure();
  if (answer.value.why) throw gone;
  return orderToJson(order.order);
}

/**
 * Everything a wallet signed that is not over, also what nobody can pay at this
 * moment: such a price wakes up when the puppet comes back, and its owner has to
 * be able to take it down. The signatures stay here, so the list is no use to
 * anybody else.
 */
export async function ordersOf(who: string | null): Promise<OrderWithCounterJson[]> {
  if (!who || !isAddress(who, { strict: false })) throw new WorldError("That is not a wallet.");
  const rows = await orUnsure(store.openOrdersOf([who]));
  return rows.map((row) => ({ ...(row.order as unknown as OrderWithCounterJson), signature: "0x" }));
}

const write = few(16, async (tx: Hash) => {
  const done = await chain.payment(tx).catch(() => { throw unsure(); });
  if (!done) throw new WorldError("That payment is not there yet. Try again in a minute.", 404);
  if (done === "failed") throw new WorldError("That payment did not go through.");
  for (const s of done.sold) await store.sell(s.hash, { ...s, tx, at: done.at });
  if (done.cancelled.length) await store.close(done.cancelled, "cancelled", done.at);
  for (const c of done.cleared) await store.clear(c.maker, c.counter, done.at);
  shown = null;
});

const settling = new Map<Hash, Promise<void>>();

/** Somebody says a payment went through. The receipt on the chain says what it did. Each is looked up once, however often it is sent. */
export async function settle(raw: unknown): Promise<void> {
  const tx = String((raw as { tx?: unknown } | null)?.tx).toLowerCase() as Hash;
  if (!HASH.test(tx)) throw new WorldError("That is not a payment.");
  if (settling.size > 5_000) settling.clear();
  if (!settling.has(tx)) {
    settling.set(tx, write(tx));
    // One that could not be found may be asked about again, a little later.
    settling.get(tx)!.catch(() => setTimeout(() => settling.delete(tx), 8 * SECOND).unref());
  }
  return settling.get(tx);
}
