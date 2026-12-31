import { parseEther, type Address, type Hash } from "viem";
import { badPrice, changeOf, endOf, getsOf, oddOffer, oddPrice, oldOf, stepOf, typing, undercut, until, type Deed } from "@/components/shop/trade/terms";
import type { MarketView, Price } from "@/lib/market/types";

/** The sums and sentences of a trade, and what a finished one changes on the page. */

const wei = (avax: string) => parseEther(avax).toString();
const who = (n: number) => `0x${String(n).repeat(40)}` as Address;
const name = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as Hash;
const NOW = Date.UTC(2027, 0, 1) / 1000;
const DAY = 86_400;

let made = 0;
const price = (kind: Price["kind"], id: number | null, maker: Address, avax: string, days = 7): Price => ({ hash: name(++made), kind, id, maker, price: wei(avax), endsAt: NOW + days * DAY });

/** Three puppets: 1 and 2 belong to the first wallet, 3 to the second. */
const shop = (more: Partial<MarketView> = {}): MarketView => ({
  open: true,
  usd: 5.75,
  royalty: { to: who(9), bps: 600 },
  owners: [who(1), who(2)],
  ownerOf: [0, 0, 1],
  listings: [],
  offers: [],
  sales: [],
  checkedAt: new Date(NOW * 1000).toISOString(),
  ...more,
});
const ownerOf = (view: MarketView, id: number) => view.owners[view.ownerOf[id - 1]];

describe("a price as it is typed", () => {
  test("digits, one point or comma, four decimals: anything else is not typed at all", () => {
    expect(typing("0.5", "0.")).toBe("0.5");
    expect(typing("0,5", "0,")).toBe("0,5");
    expect(typing("12abc", "1")).toBe("12");
    expect(typing("0.12345", "0.1234")).toBe("0.1234");
    expect(typing("1.2.3", "1.2")).toBe("1.2");
    expect(typing("-5", "")).toBe("5");
    expect(typing("12345678", "1234567")).toBe("1234567");
  });

  test("too low and too high are said, an unfinished number is not", () => {
    expect(badPrice("")).toBeNull();
    expect(badPrice("0.")).toBeNull();
    expect(badPrice("0.5")).toBeNull();
    expect(badPrice("0.0001")).toBe("The lowest price is 0.001 AVAX.");
    expect(badPrice("2000000")).toBe("The highest price is 1,000,000 AVAX.");
  });

  test("the seller gets the price less Isbjorn's share, to the last wei", () => {
    expect(getsOf(parseEther("0.2"), { to: who(9), bps: 600 })).toBe(parseEther("0.188"));
    expect(getsOf(BigInt(101), { to: who(9), bps: 600 })).toBe(BigInt(95));
    expect(getsOf(parseEther("1"), { to: who(9), bps: 0 })).toBe(parseEther("1"));
  });
});

describe("a slip of the finger", () => {
  const cheap = price("listing", 3, who(2), "1");
  test("selling for less than half of the cheapest other one", () => {
    expect(oddPrice(shop({ listings: [cheap] }), [1], parseEther("0.4"))).toBe("That is less than half of the cheapest one, 1 AVAX.");
    expect(oddPrice(shop({ listings: [cheap] }), [1], parseEther("0.5"))).toBeNull();
  });
  test("its own old price does not count, the last sale does", () => {
    expect(oddPrice(shop({ listings: [cheap] }), [3], parseEther("0.1"))).toBeNull();
    expect(oddPrice(shop({ sales: [{ id: 2, price: wei("0.6"), at: "2026-12-01", tx: null, on: "Telescope" }] }), [1], parseEther("0.2"))).toBe("That is less than half of the last sale, 0.6 AVAX.");
  });
  test("an offer that costs as much as buying", () => {
    expect(oddOffer(shop({ listings: [cheap] }), 3, parseEther("1"))).toBe("You can buy it for 1 AVAX right now.");
    expect(oddOffer(shop({ listings: [cheap] }), null, parseEther("2"))).toBe("The cheapest puppet costs 1 AVAX right now.");
    expect(oddOffer(shop({ listings: [cheap] }), 3, parseEther("0.9"))).toBeNull();
    expect(oddOffer(shop({ listings: [cheap] }), 1, parseEther("5"))).toBeNull();
  });
  test("an old price comes down first when it is lower, or the same and stands longer", () => {
    const old = price("listing", 1, who(1), "0.5", 7);
    const view = shop({ listings: [old] });
    expect(undercut(view, [1], parseEther("0.9"), 7, NOW * 1000)).toBe(true);
    expect(undercut(view, [1], parseEther("0.4"), 7, NOW * 1000)).toBe(false);
    expect(undercut(view, [1], parseEther("0.5"), 1, NOW * 1000)).toBe(true);
    expect(undercut(view, [1], parseEther("0.5"), 30, NOW * 1000)).toBe(false);
    expect(undercut(view, [2], parseEther("0.9"), 7, NOW * 1000)).toBe(false);
  });
});

describe("the words", () => {
  test("a day, and the hour as well when it is nearly over", () => {
    expect(until(NOW + 7 * DAY, NOW * 1000)).toBe("8 January");
    expect(until(NOW + DAY, NOW * 1000)).toMatch(/^2 January, \d\d:\d\d$/);
  });
  test("every question for the wallet has its own step", () => {
    expect(stepOf({ ask: "buy", wei: parseEther("0.5") })).toBe("Pay 0.5 AVAX");
    expect(stepOf({ ask: "aside", wei: parseEther("0.2") })).toBe("Set 0.2 AVAX aside");
    expect(stepOf({ ask: "price", count: 3 })).toBe("Set 3 prices");
    expect(stepOf({ ask: "price" })).toBe("Set the price");
    expect(stepOf({ ask: "down", count: 2 })).toBe("Take the old prices down");
    expect(stepOf({ ask: "down", count: 1, offers: 0 })).toBe("Take the old price down");
    expect(stepOf({ ask: "down", count: 1, offers: 1 })).toBe("Take the old offer back");
    expect(stepOf({ ask: "down", count: 3, offers: 1 })).toBe("Take the old prices and offers down");
  });
  test("what was signed long ago, in a few words", () => {
    const [a, b, c] = [price("listing", 4, who(1), "0.1"), price("listing", 5, who(1), "0.1"), price("offer", null, who(1), "0.2")];
    expect(oldOf([a])).toBe("1 old price");
    expect(oldOf([a, b])).toBe("2 old prices");
    expect(oldOf([c])).toBe("1 old offer");
    expect(oldOf([a, c, b])).toBe("2 old prices and 1 old offer");
  });
  test("how it ended", () => {
    const seen = price("offer", null, who(2), "0.2");
    expect(endOf({ do: "buy", seen: price("listing", 26, who(1), "0.12") })).toBe("Puppet #26 is yours.");
    expect(endOf({ do: "sell", ids: [1, 2, 3], price: wei("1.5"), days: 7 })).toBe("3 puppets are for sale for 1.5 AVAX each.");
    expect(endOf({ do: "yes", seen, id: 7 }, wei("0.188"))).toBe(`You got 0.188 AVAX. Puppet #7 went to ${who(2).slice(0, 6)}…${who(2).slice(-4)}.`);
    expect(endOf({ do: "money" }, wei("0.05"))).toBe("0.05 AVAX is plain AVAX again.");
    expect(endOf({ do: "old-down" })).toBe("What was old is taken down.");
  });
});

describe("what a finished trade changes on the page", () => {
  const me = who(3);

  test("bought: it is mine and not for sale, and the shop's own word ends the change", () => {
    const seen = price("listing", 3, who(2), "0.5");
    const was = shop({ listings: [seen] });
    const change = changeOf(was, { do: "buy", seen }, me);
    const now = change(was);
    expect(ownerOf(now, 3)).toBe(me);
    expect(now.listings).toEqual([]);
    expect(ownerOf(now, 1)).toBe(who(1));
    // Nothing of the old view was touched.
    expect(was.owners).toHaveLength(2);
    expect(was.listings).toHaveLength(1);
    // The shop has heard: the very same view comes back.
    const heard = shop({ owners: [who(1), me], ownerOf: [0, 0, 1] });
    expect(change(heard)).toBe(heard);
  });

  test("a new price shows at once, cheapest first, and what undercut it is gone", () => {
    const [mine, theirs] = [price("listing", 1, who(1), "0.5", 30), price("listing", 3, who(2), "0.7")];
    const was = shop({ listings: [mine, theirs] });
    const higher = price("listing", 1, who(1), "0.9", 30);
    const up = changeOf(was, { do: "sell", ids: [1], price: wei("0.9"), days: 30 }, who(1), [higher])(was);
    expect(up.listings.map((l) => l.hash)).toEqual([theirs.hash, higher.hash]);
    // A lower price costs nothing: the old one stands beside it, and the cheaper one is found first.
    const lower = price("listing", 1, who(1), "0.4", 30);
    const down = changeOf(was, { do: "sell", ids: [1], price: wei("0.4"), days: 30 }, who(1), [lower]);
    expect(down(was).listings.map((l) => l.hash)).toEqual([lower.hash, mine.hash, theirs.hash]);
    const heard = shop({ listings: [lower, mine, theirs] });
    expect(down(heard)).toBe(heard);
  });

  test("said yes: the puppet is theirs, and the offer and its price are gone", () => {
    const [offer, listed, other] = [price("offer", 1, who(2), "0.2"), price("listing", 1, who(1), "0.6"), price("offer", null, who(4), "0.1")];
    const was = shop({ listings: [listed], offers: [offer, other] });
    const now = changeOf(was, { do: "yes", seen: offer, id: 1 }, who(1))(was);
    expect(ownerOf(now, 1)).toBe(who(2));
    expect(now.listings).toEqual([]);
    expect(now.offers).toEqual([other]);
  });

  test("an offer goes in, highest first, and comes out again", () => {
    const [low, high] = [price("offer", null, who(4), "0.1"), price("offer", null, me, "0.3")];
    const was = shop({ offers: [low] });
    const out = changeOf(was, { do: "offer", id: null, price: wei("0.3"), days: 7 }, me, [high])(was);
    expect(out.offers).toEqual([high, low]);
    expect(changeOf(out, { do: "back", seen: high }, me)(out).offers).toEqual([low]);
  });

  test("taken down: only what stood then, so a price set a moment later stays", () => {
    const old = price("listing", 1, who(1), "0.5");
    const was = shop({ listings: [old] });
    const down = changeOf(was, { do: "down", id: 1 }, who(1));
    expect(down(was).listings).toEqual([]);
    const again = shop({ listings: [price("listing", 1, who(1), "0.8")] });
    expect(down(again)).toBe(again);
  });

  test("everything down: mine goes, everybody else's stays", () => {
    const [mine, offer, theirs] = [price("listing", 1, who(1), "0.5"), price("offer", 3, who(1), "0.2"), price("listing", 3, who(2), "0.7")];
    const was = shop({ listings: [mine, theirs], offers: [offer] });
    const now = changeOf(was, { do: "all-down" }, who(1).toUpperCase().replace("0X", "0x"))(was);
    expect(now.listings).toEqual([theirs]);
    expect(now.offers).toEqual([]);
  });

  test("nothing is guessed while nobody knows who has what, and plain money changes nothing", () => {
    const seen = price("listing", 3, who(2), "0.5");
    const blind = shop({ owners: [], ownerOf: [] });
    expect(changeOf(blind, { do: "buy", seen }, me)(blind)).toBe(blind);
    const view = shop();
    expect(changeOf(view, { do: "money" } as Deed, me)(view)).toBe(view);
    // What sleeps was never on the shelf, so taking it down changes nothing there.
    expect(changeOf(view, { do: "old-down" }, me)(view)).toBe(view);
  });
});
