import { beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest } from "next/server";
import { ANN, bent, BO, CY, DAO, listing, offer, royalty } from "./market-fakes";

/** What the chain and the database would say. Every test starts from a good day. */
const world: any = {};
const rows: any[] = [];
const silent = () => new Promise<any>(() => undefined);
const heard = (value: any) => (world.chain === "down" ? null : world.chain === "slow" ? silent() : { at: Date.now() - (world.age ?? 0), value });
const chain: any = {
  __esModule: true,
  royalty: jest.fn(async () => heard(world.royalty)),
  dollars: jest.fn(async () => heard(5.75)),
  owners: jest.fn(async () => heard([ANN, BO, null, ANN])),
  now: jest.fn(async () => (world.chain === "slow" ? silent() : Date.now())),
  standing: jest.fn(async (o: any) => heard(world.no[o.hash] ?? { why: null, over: null })),
  unsigned: jest.fn(async (orders: any) => orders.find((o: any) => world.forged.includes(o.hash)) ?? null),
  payment: jest.fn(async (tx: any) => world.payments[tx] ?? null),
};
const disk = async <T>(work: () => T): Promise<T> => {
  if (world.database === "down") throw new Error("mongodb://name:secret@host does not answer");
  return world.database === "slow" ? silent() : work();
};
const open = () => rows.filter((r) => r.status === "open");
/** Also what the shop took off its shelf: it is still signed. */
const signed = () => rows.filter((r) => r.status === "open" || r.status === "dropped");
const store: any = {
  __esModule: true,
  openNames: jest.fn(() => disk(() => open().map((r) => r.hash))),
  ordersNamed: jest.fn((names: any) => disk(() => rows.filter((r) => names.includes(r.hash)))),
  openOrder: jest.fn((hash: any) => disk(() => open().find((r) => r.hash === hash) ?? null)),
  signedBy: jest.fn((makers: any) => disk(() => signed().filter((r) => makers.some((m: string) => m.toLowerCase() === r.maker.toLowerCase())))),
  countOpen: jest.fn((kind: any) => disk(() => world.count?.[kind] ?? open().filter((r) => r.kind === kind).length)),
  sales: jest.fn((most: any) => disk(() => rows.filter((r) => r.status === "sold").sort((a, b) => b.closedAt - a.closedAt).slice(0, most))),
  keep: jest.fn((orders: any) => disk(() => orders.filter((o: any) => !rows.some((r) => r.hash === o.hash)).forEach((o: any) => put(o)))),
  close: jest.fn((names: any, status: any, closedAt = new Date()) =>
    disk(() => {
      const hit = (status === "dropped" ? open() : signed()).filter((r) => names.includes(r.hash));
      hit.forEach((r) => Object.assign(r, { status, closedAt }));
      return { count: hit.length };
    })),
  drop: jest.fn((names: string[]) => disk(() => void rows.splice(0, rows.length, ...rows.filter((r) => !names.includes(r.hash))))),
  sweep: jest.fn(() => disk(() => ({ count: 0 }))),
  sell: jest.fn((hash: any, { taker, id, tx, at }: any) => disk(() => rows.filter((r) => r.hash === hash).forEach((r) => Object.assign(r, { status: "sold", taker, txHash: tx, closedAt: at, tokenId: id ?? r.tokenId })))),
  clear: jest.fn(() => disk(() => undefined)),
};
const settings = { marketOpen: true };

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => settings }));
jest.mock("@/lib/market/chain", () => chain);
jest.mock("@/lib/market/store", () => store);

import { orderToJson } from "@opensea/seaport-js";
import * as shelfRoute from "@/app/api/market/route";
import * as orderRoute from "@/app/api/market/orders/[hash]/route";
import * as ordersRoute from "@/app/api/market/orders/route";
import * as settledRoute from "@/app/api/market/settled/route";
import { asleepFor, marketView, openOrder, ordersOf, settle, takeOrders } from "@/lib/market/market";
import { readOrder } from "@/lib/market/orders";
import { SOLD_ON_SALVOR } from "@/lib/market/read";

const SLEEPS = { why: "Puppet #5 is not in that wallet.", over: null };
const UNSURE = "503 Prices cannot be checked right now. Try again in a minute.";
const read = (order: any) => readOrder(order, order.asks ?? royalty);
const hashOf = (order: any) => read(order).hash;
/** Straight onto the shelf, the way `keep` does it. */
const put = (o: any, more = {}) => rows.push({ hash: o.hash, kind: o.kind, tokenId: o.id, maker: o.maker, price: o.price, order: JSON.parse(JSON.stringify(orderToJson(o.order))), status: "open", taker: null, txHash: null, closedAt: null, ...more });
const refused = (work: Promise<unknown>) => work.then(() => "taken", (e) => `${e.status ?? "?"} ${e.message}`);
/** The same order with another salt is another order. */
const again = (order: any, salt: number) => bent(order, (p) => (p.salt = String(salt)));
const later = (seconds: number) => jest.advanceTimersByTimeAsync(seconds * 1_000);
let payments = 0;
const newTx = () => `0x${(++payments).toString(16).padStart(64, "0")}` as const;

let sale: any;
let cheap: any;
let bid: any;
let anyBid: any;
beforeAll(async () => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "queueMicrotask", "setImmediate", "performance"] });
  [sale, cheap, bid, anyBid] = await Promise.all([listing(ANN, 5, "1", { days: 30 }), listing(ANN, 6, "0.5", { days: 30 }), offer(BO, 5, "0.4", { days: 30 }), offer(CY, null, "0.9", { days: 30 })]);
});
beforeEach(async () => {
  Object.assign(world, { chain: "up", database: "up", royalty, no: {}, forged: [], payments: {}, count: null, age: 0 });
  rows.length = 0;
  settings.marketOpen = true;
  await later(2);
  jest.clearAllMocks();
});

describe("what the shop shows", () => {
  it("has the cheapest first, the highest offer first, and only what can be paid", async () => {
    for (const o of [sale, cheap, bid, anyBid]) put(read(o));
    const asleep = again(sale, 1);
    put(read(asleep));
    world.no[hashOf(asleep)] = SLEEPS;
    const view = await marketView();
    expect(view.listings.map((l) => l.id)).toEqual([6, 5]);
    expect(view.offers.map((o) => o.id)).toEqual([null, 5]);
    expect(view.listings[1]).toEqual({ hash: hashOf(sale), kind: "listing", id: 5, maker: ANN, price: "1000000000000000000", endsAt: read(sale).endsAt });
    expect(view).toMatchObject({ open: true, usd: 5.75, royalty, owners: [ANN, BO], ownerOf: [0, 1, -1, 0] });
    expect(Date.now() - Date.parse(view.checkedAt!)).toBeLessThan(1_000);
  });

  it("puts our own sales before the ones on Salvor, newest first", async () => {
    put(read(sale), { status: "sold", closedAt: new Date("2027-01-02"), txHash: null });
    put(read(cheap), { status: "sold", closedAt: new Date("2027-01-03"), txHash: "0xabc" });
    const { sales } = await marketView();
    expect(sales.slice(0, 2)).toEqual([
      { id: 6, price: "500000000000000000", at: "2027-01-03T00:00:00.000Z", tx: "0xabc", on: "Telescope" },
      { id: 5, price: "1000000000000000000", at: "2027-01-02T00:00:00.000Z", tx: null, on: "Telescope" },
    ]);
    expect(sales.slice(2)).toEqual(SOLD_ON_SALVOR);
  });

  it("shows no price when the chain is silent, whether it says so or not", async () => {
    put(read(sale));
    for (const chain of ["down", "slow"]) {
      world.chain = chain;
      const asked = marketView();
      await later(20);
      expect(await asked).toEqual({ open: true, usd: null, royalty: null, owners: [], ownerOf: [], listings: [], offers: [], sales: SOLD_ON_SALVOR, checkedAt: null });
    }
    expect(open()).toHaveLength(1);
  });

  it("does not say that it looked when the last answer is old", async () => {
    world.age = 91_000;
    expect((await marketView()).checkedAt).toBeNull();
  });

  it("shows everything else when the database is silent", async () => {
    for (const database of ["down", "slow"]) {
      world.database = database;
      const asked = marketView();
      await later(20);
      expect(await asked).toMatchObject({ usd: 5.75, royalty, owners: [ANN, BO], listings: [], offers: [], sales: SOLD_ON_SALVOR, checkedAt: expect.any(String) });
    }
  });

  it("never shows a row that somebody changed, and shows the others", async () => {
    // Orders the server has not read before: one that it has read cannot be changed under it, because it keeps its own copy.
    const good = read(cheap);
    const [changed, gone] = [again(sale, 71), again(bid, 72)];
    put(good);
    put(read(changed), { order: bent(changed, (p) => ((p.consideration[0].startAmount = p.consideration[0].endAmount = "470000000000000000"), (p.consideration[1].startAmount = p.consideration[1].endAmount = "30000000000000000"))) });
    put(read(gone), { order: null });
    put(read(anyBid), { hash: `0x${"9".repeat(64)}` });
    const view = await marketView();
    expect([...view.listings, ...view.offers].map((p) => p.hash)).toEqual([good.hash]);
  });

  it("shows no price under a royalty that is not today's", async () => {
    put(read(sale));
    expect((await marketView()).listings).toHaveLength(1);
    for (const [asks, shown] of [[{ to: DAO, bps: 500 }, 0], [{ to: BO, bps: 600 }, 0], [null, 0], [royalty, 1]] as const) {
      world.royalty = asks;
      await later(1);
      expect((await marketView()).listings).toHaveLength(shown);
    }
  });

  it("closes what the chain says is over, and neither waits for that nor falls over it", async () => {
    for (const o of [sale, cheap, bid]) put(read(o));
    world.no = { [hashOf(sale)]: { why: "That has already been sold.", over: "sold" }, [hashOf(cheap)]: { why: "That price has been taken down.", over: "cancelled" } };
    store.close.mockImplementationOnce(silent).mockImplementationOnce(async () => { throw new Error("no"); });
    expect(await marketView()).toMatchObject({ listings: [], offers: [{ id: 5 }] });
    await later(1);
    await marketView();
    await later(0);
    expect(rows.map((r) => r.status)).toEqual(["sold", "cancelled", "open"]);
  });

  it("asks who has the puppets again after a sale, because one of them has moved", async () => {
    const soldAt = new Date(Date.now() - 500);
    put(read(sale), { status: "sold", closedAt: soldAt });
    await marketView();
    expect(chain.owners).toHaveBeenCalledWith(soldAt.getTime() + 2_000);
  });

  it("works it out once a second however many people look, and reads each order once", async () => {
    put(read(again(sale, 77)));
    const many = await Promise.all(Array.from({ length: 200 }, () => marketView()));
    expect(new Set(many).size).toBe(1);
    expect(chain.royalty).toHaveBeenCalledTimes(1);
    await later(1);
    await marketView();
    expect(chain.royalty).toHaveBeenCalledTimes(2);
    expect(store.ordersNamed).toHaveBeenCalledTimes(1);
  });
});

describe("taking prices in", () => {
  const take = (...orders: any[]) => takeOrders({ orders });

  it("takes nothing while trading is off, and does not even look at it", async () => {
    settings.marketOpen = false;
    expect(await refused(take(sale))).toBe("403 Trading opens soon.");
    expect(await refused(takeOrders(null))).toBe("403 Trading opens soon.");
    for (const f of [chain.royalty, chain.standing, chain.unsigned, store.keep]) expect(f).not.toHaveBeenCalled();
  });

  it("keeps what the order says, whatever is written beside it", async () => {
    const prices = await take({ ...sale, price: "1", hash: "0x1", maker: BO, kind: "offer", id: 9, parameters: { ...sale.parameters, note: "hello" } });
    expect(prices).toEqual([{ hash: hashOf(sale), kind: "listing", id: 5, maker: ANN, price: "1000000000000000000", endsAt: read(sale).endsAt }]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ maker: ANN, price: "1000000000000000000", order: sale });
  });

  it("takes the same order twice without a second price", async () => {
    await take(sale, sale);
    expect(await take(sale)).toHaveLength(1);
    expect(rows).toHaveLength(1);
  });

  it("shows a new price at once", async () => {
    await marketView();
    await take(sale);
    expect((await marketView()).listings).toHaveLength(1);
  });

  it("refuses what is not a list of orders", async () => {
    for (const junk of [null, undefined, "x", 5, {}, { orders: null }, { orders: [] }, { orders: sale }, { orders: [null] }, [sale]]) expect(await refused(takeOrders(junk))).toBe("400 That is not an order.");
    expect(await refused(take(...Array.from({ length: 51 }, (_, i) => again(sale, i))))).toBe("400 50 at once is the most.");
    expect(store.keep).not.toHaveBeenCalled();
  });

  it("takes all of them or none", async () => {
    const short = bent(cheap, (p) => (p.consideration[1].recipient = BO));
    expect(await refused(take(sale, short))).toBe("400 The royalty is not the one the puppets ask for.");
    world.no[hashOf(cheap)] = { why: "Puppet #6 is not in that wallet.", over: null };
    expect(await refused(take(sale, cheap))).toBe("400 Puppet #6 is not in that wallet.");
    world.no = {};
    world.forged = [hashOf(cheap)];
    expect(await refused(take(sale, cheap))).toBe("400 The price for Puppet #6 was not confirmed by the wallet it names.");
    world.forged = [hashOf(anyBid)];
    expect(await refused(take(anyBid))).toBe("400 That offer was not confirmed by the wallet it names.");
    expect(rows).toHaveLength(0);
  });

  it("takes nothing when the chain or the database cannot be asked", async () => {
    world.chain = "down";
    expect(await refused(take(sale))).toBe(UNSURE);
    world.chain = "up";
    chain.standing.mockResolvedValueOnce(null);
    expect(await refused(take(sale))).toBe(UNSURE);
    world.age = 11_000;
    expect(await refused(take(sale))).toBe(UNSURE);
    world.age = 0;
    chain.unsigned.mockRejectedValueOnce(new Error("no"));
    expect(await refused(take(sale))).toBe(UNSURE);
    world.database = "down";
    expect(await refused(take(sale))).toBe(UNSURE);
    expect(rows).toHaveLength(0);
  });

  it("allows five prices for one puppet and fifty offers, and counts those on their way", async () => {
    const five = Array.from({ length: 5 }, (_, i) => again(sale, i));
    await take(...five.slice(0, 4));
    expect(await refused(take(five[4], again(sale, 5)))).toBe("400 Puppet #5 has 5 prices already. Take them down first.");
    await take(five[4]);
    await take(five[0]);
    await take(cheap);
    await take(...Array.from({ length: 49 }, (_, i) => again(anyBid, i)));
    expect(await refused(take(again(anyBid, 50), again(anyBid, 51)))).toBe("400 50 offers at a time is the most. Take some down first.");
    await take(again(anyBid, 50));
    await take(bid);
    expect(rows).toHaveLength(5 + 1 + 50 + 1);
  });

  it("stops when the shop is full, for offers and for prices apart", async () => {
    world.count = { offer: 1_000, listing: 2_999 };
    expect(await refused(take(bid))).toBe("503 The shop is full of higher offers right now. Offer more, or try again later.");
    await take(sale);
    world.count = { offer: 0, listing: 3_000 };
    expect(await refused(take(cheap))).toBe("503 The shop is full right now. Try again later.");
    await take(sale);
    expect(rows).toHaveLength(1);
  });

  it("makes room on a full shelf: first what nobody can pay, then lower offers for a higher one", async () => {
    const low = await offer(BO, 5, "0.2", { days: 30 });
    put(read(anyBid));
    put(read(low));
    world.no[hashOf(anyBid)] = SLEEPS;
    await marketView();
    world.count = { offer: 1_000 };
    await take(bid);
    expect(rows.map((r) => r.status)).toEqual(["dropped", "open", "open"]);
    // Nothing sleeps now. A higher offer takes the place of the lowest, and a lower one does not get in.
    await later(2);
    await take(await offer(CY, null, "0.3", { days: 30 }));
    expect(rows.map((r) => r.status)).toEqual(["dropped", "dropped", "open", "open"]);
    expect(await refused(take(await offer(CY, null, "0.25", { days: 30 })))).toBe("503 The shop is full of higher offers right now. Offer more, or try again later.");
    // What left the shelf is not shown, and still counts as signed by its maker.
    await later(2);
    expect((await marketView()).offers.map((o) => o.price)).toEqual([read(bid).price, "300000000000000000"]);
    expect(await ordersOf(BO)).toHaveLength(2);
    expect((await asleepFor(BO))!.map((o) => o.hash)).toEqual([hashOf(low)]);
  });

  it("refuses what is nearly over, and takes back a batch that got past the count", async () => {
    expect(await refused(take(await listing(ANN, 5, "1", { days: 0.4 })))).toBe("400 That ends too soon. Set it again.");
    // Another batch landed between the count and the keeping.
    const others = Array.from({ length: 50 }, (_, i) => read(again(anyBid, i)));
    store.keep.mockImplementationOnce(async (orders: ReturnType<typeof read>[]) => [...others, ...orders].forEach((o) => put(o)));
    expect(await refused(take(again(anyBid, 99)))).toBe("400 50 offers at a time is the most. Take some down first.");
    expect(rows).toHaveLength(50);
    expect(store.sweep).not.toHaveBeenCalled();
    rows.length = 0;
    await take(anyBid);
    expect(store.sweep).toHaveBeenCalledTimes(1);
  });

  it("refuses a higher price while a lower one can still be paid", async () => {
    const [high, low, lowest, hers] = await Promise.all([listing(ANN, 5, "3"), listing(ANN, 5, "0.2"), listing(ANN, 5, "0.1"), listing(BO, 5, "0.05")]);
    for (const o of [low, lowest, hers]) put(read(o));
    expect(await refused(take(high))).toBe("400 Puppet #5 is still for sale at 0.1 AVAX. Take that down first.");
    expect(await take(await listing(ANN, 5, "0.09"))).toHaveLength(1);
    // What sleeps cannot be paid. The browser takes it down first, because it can wake up.
    for (const r of rows) world.no[r.hash] = SLEEPS;
    expect(await take(high)).toHaveLength(1);
  });

  it("lets eight in at a time", async () => {
    world.chain = "slow";
    const eight = Array.from({ length: 8 }, (_, i) => refused(take(again(sale, i))));
    expect(await refused(take(sale))).toBe("429 The shop is busy. Try again in a moment.");
    await later(20);
    expect(await Promise.all(eight)).toEqual(Array(8).fill(UNSURE));
    world.chain = "up";
    expect(await take(sale)).toHaveLength(1);
  });
});

describe("handing an order out", () => {
  it("gives it with its signature while it stands, and never while trading is off", async () => {
    put(read(sale));
    expect(await openOrder(hashOf(sale))).toEqual(sale);
    expect(await openOrder(hashOf(sale).toUpperCase().replace("0X", "0x"))).toEqual(sale);
    settings.marketOpen = false;
    expect(await refused(openOrder(hashOf(sale)))).toBe("403 Trading opens soon.");
  });

  it("does not give out what cannot be paid, is not there, or was changed", async () => {
    put(read(sale));
    for (const junk of ["", "0x1", "5", `0x${"1".repeat(64)}`, `0x${"1".repeat(65)}`, "../route"]) expect(await refused(openOrder(junk))).toBe("404 That price is gone.");
    world.no[hashOf(sale)] = SLEEPS;
    expect(await refused(openOrder(hashOf(sale)))).toBe("404 That price is gone.");
    world.no = {};
    rows[0].order = again(sale, 5);
    expect(await refused(openOrder(hashOf(sale)))).toBe("404 That price is gone.");
    rows[0] = { ...rows[0], order: sale, status: "sold" };
    expect(await refused(openOrder(hashOf(sale)))).toBe("404 That price is gone.");
  });

  it("says so when it cannot know", async () => {
    put(read(sale));
    world.chain = "down";
    expect(await refused(openOrder(hashOf(sale)))).toBe(UNSURE);
    world.chain = "up";
    world.database = "down";
    expect(await refused(openOrder(hashOf(sale)))).toBe(UNSURE);
  });

  it("lists everything a wallet signed for its owner, also what sleeps, and never a signature", async () => {
    for (const o of [sale, cheap, bid]) put(read(o));
    world.no[hashOf(sale)] = SLEEPS;
    settings.marketOpen = false;
    expect(await ordersOf(ANN.toLowerCase())).toEqual([sale, cheap].map((o) => ({ parameters: o.parameters, signature: "0x" })));
    expect(await ordersOf(CY)).toEqual([]);
    for (const junk of [null, "", "0x12", "ann", { $ne: null } as any]) expect(await refused(ordersOf(junk))).toBe("400 That is not a wallet.");
  });

  it("tells a wallet what of its own sleeps, and closes what turns out to be over", async () => {
    for (const o of [sale, cheap, bid]) put(read(o));
    expect(await asleepFor(ANN)).toEqual([]);
    world.no[hashOf(sale)] = SLEEPS;
    world.no[hashOf(cheap)] = { why: "That has already been sold.", over: "sold" };
    settings.marketOpen = false;
    expect(await asleepFor(ANN.toLowerCase())).toEqual([expect.objectContaining({ hash: hashOf(sale), kind: "listing", id: 5 })]);
    await later(1);
    expect(rows.map((r) => r.status)).toEqual(["open", "sold", "open"]);
    expect(await asleepFor(CY)).toEqual([]);
    world.chain = "down";
    expect(await asleepFor(ANN)).toBeNull();
    expect(await refused(asleepFor("ann"))).toBe("400 That is not a wallet.");
  });
});

describe("payments", () => {
  const at = new Date("2027-01-05T10:00:00Z");
  const nothing = { at, sold: [], cancelled: [], cleared: [] };

  it("writes down who bought which puppet, when, and the receipt", async () => {
    for (const o of [sale, anyBid]) put(read(o));
    const tx = newTx();
    world.payments[tx] = { ...nothing, sold: [{ hash: hashOf(sale), taker: BO, id: 5 }, { hash: hashOf(anyBid), taker: ANN, id: 17 }] };
    await settle({ tx: tx.toUpperCase().replace("0X", "0x") });
    expect(rows).toMatchObject([{ status: "sold", taker: BO, txHash: tx, closedAt: at, tokenId: 5 }, { status: "sold", taker: ANN, txHash: tx, tokenId: 17 }]);
    expect((await marketView()).sales.slice(0, 2).map((s) => s.id).sort()).toEqual([17, 5]);
  });

  it("closes what was taken down, one by one or all at once", async () => {
    put(read(sale));
    const tx = newTx();
    world.payments[tx] = { ...nothing, cancelled: [hashOf(sale)], cleared: [{ maker: BO, counter: BigInt(9) }] };
    await settle({ tx });
    expect(rows[0]).toMatchObject({ status: "cancelled", closedAt: at });
    expect(store.clear).toHaveBeenCalledWith(BO, BigInt(9), at);
  });

  it("looks a payment up once, however often somebody sends it", async () => {
    const tx = newTx();
    world.payments[tx] = nothing;
    await Promise.all(Array.from({ length: 50 }, () => settle({ tx })));
    await later(60);
    await settle({ tx });
    expect(chain.payment).toHaveBeenCalledTimes(1);
  });

  it("looks again a little later when it was not there, or the chain did not answer", async () => {
    const tx = newTx();
    expect(await refused(settle({ tx }))).toBe("404 That payment is not there yet. Try again in a minute.");
    expect(await refused(settle({ tx }))).toBe("404 That payment is not there yet. Try again in a minute.");
    expect(chain.payment).toHaveBeenCalledTimes(1);
    await later(8);
    chain.payment.mockRejectedValueOnce(new Error("no"));
    expect(await refused(settle({ tx }))).toBe(UNSURE);
    await later(8);
    world.payments[tx] = nothing;
    expect(await refused(settle({ tx }))).toBe("taken");
  });

  it("refuses a payment that failed, and what is no payment", async () => {
    const tx = newTx();
    world.payments[tx] = "failed";
    expect(await refused(settle({ tx }))).toBe("400 That payment did not go through.");
    for (const junk of [null, {}, { tx: 5 }, { tx: "0x12" }, { tx: `${tx}0` }, tx]) expect(await refused(settle(junk))).toBe("400 That is not a payment.");
  });
});

describe("the routes", () => {
  const ask = (path: string, body?: BodyInit) => new NextRequest(`http://localhost/api/market${path}`, body === undefined ? {} : { method: "POST", body, duplex: "half" } as any);
  const answer = async (res: Response) => {
    expect(res.headers.get("cache-control")).toBe("no-store");
    return [res.status, await res.json()];
  };

  it("do what the brief says", async () => {
    expect(await answer(await ordersRoute.POST(ask("/orders", JSON.stringify({ orders: [sale] }))))).toEqual([200, { prices: [expect.objectContaining({ id: 5, price: "1000000000000000000" })] }]);
    expect(await answer(await shelfRoute.GET(ask("")))).toEqual([200, expect.objectContaining({ listings: [expect.objectContaining({ id: 5 })] })]);
    expect(await answer(await orderRoute.GET(ask(`/orders/${hashOf(sale)}`), { params: { hash: hashOf(sale) } }))).toEqual([200, { order: sale }]);
    expect(await answer(await ordersRoute.GET(ask(`/orders?of=${ANN}`)))).toEqual([200, { orders: [{ ...sale, signature: "0x" }] }]);
    expect(await answer(await ordersRoute.GET(ask(`/orders?of=${ANN}&asleep`)))).toEqual([200, { asleep: [] }]);
    const tx = newTx();
    world.payments[tx] = { at: new Date(), sold: [], cancelled: [hashOf(sale)], cleared: [] };
    expect(await answer(await settledRoute.POST(ask("/settled", JSON.stringify({ tx }))))).toEqual([200, { ok: true }]);
    expect(rows[0].status).toBe("cancelled");
  });

  it("refuse politely, and never say what broke inside", async () => {
    expect(await answer(await ordersRoute.POST(ask("/orders", "{")))).toEqual([400, { error: "That is not an order." }]);
    expect(await answer(await settledRoute.POST(ask("/settled", "")))).toEqual([400, { error: "That is not a payment." }]);
    expect(await answer(await orderRoute.GET(ask("/orders/1"), { params: { hash: "1" } }))).toEqual([404, { error: "That price is gone." }]);
    settings.marketOpen = false;
    expect(await answer(await ordersRoute.POST(ask("/orders", JSON.stringify({ orders: [sale] }))))).toEqual([403, { error: "Trading opens soon." }]);
    settings.marketOpen = true;
    store.keep.mockRejectedValueOnce(new Error("mongodb://name:secret@host does not answer"));
    expect(await answer(await ordersRoute.POST(ask("/orders", JSON.stringify({ orders: [sale] }))))).toEqual([500, { error: "That did not work. Try again." }]);
  });

  it("stop reading when it is too much, and never wait for the end of it", async () => {
    let sent = 0;
    const endless = new ReadableStream({ pull: (c) => { sent++; c.enqueue(new Uint8Array(50_000).fill(32)); } });
    expect(await answer(await ordersRoute.POST(ask("/orders", endless)))).toEqual([413, { error: "That is too much at once." }]);
    expect(sent).toBeLessThan(15);
    expect(await answer(await settledRoute.POST(ask("/settled", JSON.stringify({ tx: "x".repeat(2_000) }))))).toEqual([413, { error: "That is too much at once." }]);
  });

  it("have room for the biggest honest request: 50 prices from a wallet with long signatures", async () => {
    const orders = Array.from({ length: 50 }, (_, i) => ({ ...bent(sale, (p) => ((p.offer[0].identifierOrCriteria = String(i + 1)), (p.salt = String(BigInt(1) << BigInt(255))))), signature: `0x${"ab".repeat(1_990)}` }));
    expect((await answer(await ordersRoute.POST(ask("/orders", JSON.stringify({ orders })))))[0]).toBe(200);
  });

  it("are worked out for every request, never when the site is built", () => {
    for (const route of [shelfRoute, ordersRoute, orderRoute, settledRoute]) expect(route.dynamic).toBe("force-dynamic");
  });
});
