import { beforeAll, describe, expect, it } from "@jest/globals";
import { orderToJson } from "@opensea/seaport-js";
import { parseEther } from "viem";
import { HIGHEST, PUPPETS, WAVAX } from "@/lib/market/config";
import { readOrder } from "@/lib/market/orders";
import { WorldError } from "@/lib/world/errors";
import { ANN, bent, BO, DAO, listing, offer, royalty } from "./market-fakes";

/** Every way we could think of to get an order past the reader that is not what it looks like. */

const HOUR = 3_600;
const ZERO = "0x0000000000000000000000000000000000000000";
const now = Date.now();
const seconds = Math.floor(now / 1000);
const BIGGEST = ((BigInt(1) << BigInt(256)) - BigInt(1)).toString();
const TOO_BIG = (BigInt(1) << BigInt(256)).toString();
const wei = (avax: string) => parseEther(avax).toString();

let sale: any;
let bid: any;
let any: any;
beforeAll(async () => {
  [sale, bid, any] = await Promise.all([listing(ANN, 5, "1"), offer(BO, 5, "1"), offer(BO, null, "1")]);
});

const read = (order: unknown, asks = royalty) => readOrder(order, asks, now);
const why = (order: unknown) => {
  try {
    read(order);
  } catch (error) {
    // Whatever is wrong with it, people get a sentence and the server does not fall over.
    expect(error).toBeInstanceOf(WorldError);
    expect((error as WorldError).status).toBe(400);
    return (error as WorldError).message;
  }
  return "taken";
};
const amounts = (item: any, amount: string) => Object.assign(item, { startAmount: amount, endAmount: amount });
/** Both parts of the price, split the way the puppets ask for. */
const priced = (p: any, avax: bigint) => {
  const share = (avax * BigInt(600)) / BigInt(10_000);
  amounts(p.consideration[0], (avax - share).toString());
  amounts(p.consideration[1], share.toString());
};

const EXTRA = "That order has something extra in it.";
const RULES = "That order has rules Telescope does not use.";
const STAYS = "The price has to stay the same.";
const ROYALTY = "The royalty is not the one the puppets ask for.";
const NOTHING = "That is not an order.";
const CLOSED = "That price is not open now.";
const NO_PUPPET = "There is no such puppet.";
const ONLY_PUPPETS = "Only puppets are traded here.";
const ODD = "That price does not look right.";
const GOES_TO = "What the order asks for has to go to the person who signed it.";

describe("orders that are what they look like", () => {
  it("reads a price, an offer for one puppet and an offer for any", () => {
    expect(read(sale)).toMatchObject({ kind: "listing", id: 5, maker: ANN, price: wei("1"), counter: BigInt(0) });
    expect(read(bid)).toMatchObject({ kind: "offer", id: 5, maker: BO, price: wei("1") });
    expect(read(any)).toMatchObject({ kind: "offer", id: null, maker: BO, price: wei("1") });
    expect(read(sale).endsAt - seconds).toBeLessThanOrEqual(7 * 24 * HOUR);
  });

  it("comes out of the database as it went in, and without anything somebody slipped in", () => {
    for (const order of [sale, bid, any]) {
      const kept = JSON.parse(JSON.stringify(orderToJson(read({ ...order, price: "1", parameters: { ...order.parameters, note: "hello" } }).order)));
      expect(kept).toEqual(order);
      expect(read(kept)).toEqual(read(order));
    }
  });

  it("takes the first and the last puppet, small letters in an address, and every length a wallet signs in", async () => {
    for (const id of [1, 1000]) expect(read(await listing(ANN, id, "0.001")).id).toBe(id);
    expect(read(bent(sale, (p) => (p.offerer = p.offerer.toLowerCase()))).hash).toBe(read(sale).hash);
    for (const bytes of [64, 65, 131, 259]) expect(why(bent(sale, (_, o) => (o.signature = `0x${"ab".repeat(bytes)}`)))).toBe("taken");
  });

  it("takes Isbjorn's own puppets, and leaves the royalty out when the puppets ask for none", async () => {
    expect(read(bent(sale, (p) => (p.offerer = p.consideration[0].recipient = DAO))).maker).toBe(DAO);
    const none = { to: DAO, bps: 0 };
    expect(read(await listing(ANN, 5, "1", { royalty: none }), none).order.parameters.consideration).toHaveLength(1);
    expect(why(await listing(ANN, 5, "1", { royalty: none }))).toBe(ROYALTY);
  });

  it("gives a changed price another name, so the signature no longer fits it", () => {
    const cheaper = bent(sale, (p) => priced(p, parseEther("0.5")));
    expect(read(cheaper).price).toBe(wei("0.5"));
    expect(read(cheaper).hash).not.toBe(read(sale).hash);
  });
});

type Bend = (p: any, o: any) => void;
const table: [string, () => any, Bend, string][] = [
  ["a second puppet on top", () => sale, (p) => p.offer.push(p.offer[0]), EXTRA],
  ["nothing on offer", () => sale, (p) => (p.offer = []), EXTRA],
  ["somebody else who gets paid", () => sale, (p) => p.consideration.push({ ...p.consideration[1], recipient: BO }), EXTRA],
  ["somebody else who gets paid, counted in", () => sale, (p) => (p.consideration.push({ ...p.consideration[1], recipient: BO }), (p.totalOriginalConsiderationItems = "3")), ROYALTY],
  ["a tip that is not counted in", () => sale, (p) => (p.totalOriginalConsiderationItems = "1"), EXTRA],
  ["an offer with a third payment", () => bid, (p) => (p.consideration.push({ ...p.consideration[1], recipient: ANN }), (p.totalOriginalConsiderationItems = "3")), ROYALTY],
  ["an order that asks for nothing", () => sale, (p) => ((p.consideration = []), (p.totalOriginalConsiderationItems = "0")), "That order asks for nothing."],

  ["the royalty left out", () => sale, (p) => (p.consideration.pop(), (p.totalOriginalConsiderationItems = "1")), ROYALTY],
  ["the royalty short by one wei", () => sale, (p) => (amounts(p.consideration[1], (parseEther("0.06") - BigInt(1)).toString()), amounts(p.consideration[0], (parseEther("0.94") + BigInt(1)).toString())), ROYALTY],
  ["the royalty to somebody else", () => sale, (p) => (p.consideration[1].recipient = BO), ROYALTY],
  ["an offer with the royalty short by one wei", () => bid, (p) => amounts(p.consideration[1], (parseEther("0.06") - BigInt(1)).toString()), ROYALTY],
  ["an offer with the royalty to its own maker", () => bid, (p) => (p.consideration[1].recipient = BO), ROYALTY],

  ["a contract that has a say", () => sale, (p) => (p.zone = BO), RULES],
  ["a message for such a contract", () => sale, (p) => (p.zoneHash = `0x${"1".repeat(64)}`), RULES],
  ["somebody else who moves the puppet", () => sale, (p) => (p.conduitKey = `0x${"1".repeat(64)}`), RULES],
  ["a part of an order", () => sale, (p) => (p.orderType = 1), RULES],
  ["an order only some may pay", () => sale, (p) => (p.orderType = 2), RULES],
  ["an order a contract makes up on the spot", () => sale, (p) => (p.orderType = 4), RULES],

  ["a price that rises", () => sale, (p) => (p.consideration[0].endAmount = wei("9")), STAYS],
  ["a price that falls", () => sale, (p) => (p.consideration[0].endAmount = "1"), STAYS],
  ["an offer that melts away", () => bid, (p) => (p.offer[0].endAmount = "1"), STAYS],
  ["a royalty that melts away", () => sale, (p) => (p.consideration[1].endAmount = "1"), STAYS],
  ["a price of nothing", () => sale, (p) => amounts(p.consideration[0], "0"), STAYS],

  ["a puppet of another collection", () => sale, (p) => (p.offer[0].token = WAVAX), ONLY_PUPPETS],
  ["an offer for something that is no puppet", () => bid, (p) => (p.consideration[0].token = WAVAX), ONLY_PUPPETS],
  ["an offer for anything at all", () => any, (p) => (p.consideration[0].token = ZERO), ONLY_PUPPETS],
  ["two of one puppet", () => sale, (p) => amounts(p.offer[0], "2"), ONLY_PUPPETS],
  ["an offer that wants two for the price of one", () => any, (p) => amounts(p.consideration[0], "2"), ONLY_PUPPETS],
  ["puppet 0", () => sale, (p) => (p.offer[0].identifierOrCriteria = "0"), NO_PUPPET],
  ["puppet 1001", () => sale, (p) => (p.offer[0].identifierOrCriteria = "1001"), NO_PUPPET],
  ["a number too big to count", () => sale, (p) => (p.offer[0].identifierOrCriteria = BIGGEST), NO_PUPPET],
  ["a seller who leaves open which puppet", () => sale, (p) => Object.assign(p.offer[0], { itemType: 4, identifierOrCriteria: "0" }), ONLY_PUPPETS],
  ["an offer for a hidden list of puppets", () => any, (p) => (p.consideration[0].identifierOrCriteria = `0x${"1".repeat(64)}`), NO_PUPPET],
  ["an offer for a hidden list that looks like one puppet", () => any, (p) => (p.consideration[0].identifierOrCriteria = "5"), NO_PUPPET],
  ["an offer for a puppet of another kind", () => bid, (p) => (p.consideration[0].itemType = 3), NO_PUPPET],

  ["an offer in another coin", () => bid, (p) => (p.offer[0].token = PUPPETS), "A offer is paid in WAVAX."],
  ["an offer in money that cannot wait", () => bid, (p) => Object.assign(p.offer[0], { itemType: 0, token: ZERO }), "A offer is paid in WAVAX."],
  ["an offer that pays the royalty in another coin", () => bid, (p) => (p.consideration[1].token = PUPPETS), "A offer is paid in WAVAX."],
  ["a price in money that waits", () => sale, (p) => p.consideration.forEach((c: any) => Object.assign(c, { itemType: 1, token: WAVAX })), "A listing is paid in AVAX."],
  ["a price that is partly something else", () => sale, (p) => Object.assign(p.consideration[0], { itemType: 1, token: WAVAX }), "A listing is paid in AVAX."],
  ["a price with a number hidden in the money", () => sale, (p) => (p.consideration[0].identifierOrCriteria = "7"), "A listing is paid in AVAX."],
  ["a swap of one puppet for another", () => sale, (p) => Object.assign(p.consideration[0], { itemType: 2, token: PUPPETS, identifierOrCriteria: "9", startAmount: "1", endAmount: "1" }), "A listing is paid in AVAX."],

  ["money that goes to somebody else", () => sale, (p) => (p.consideration[0].recipient = BO), GOES_TO],
  ["an offer where the puppet goes to somebody else", () => bid, (p) => (p.consideration[0].recipient = ANN), GOES_TO],

  ["one that has ended", () => sale, (p) => (p.endTime = String(seconds - 1)), CLOSED],
  ["one that ends this second", () => sale, (p) => (p.endTime = String(seconds)), CLOSED],
  ["one that has not started", () => sale, (p) => (p.startTime = String(seconds + 61)), CLOSED],
  ["one that stands for 31 days", () => sale, (p) => (p.endTime = String(seconds + 31 * 24 * HOUR)), "A price can stand for 30 days at most."],
  ["one that never ends", () => sale, (p) => (p.endTime = BIGGEST), "A price can stand for 30 days at most."],

  ["more than four decimals", () => sale, (p) => priced(p, parseEther("1.00005")), ODD],
  ["next to nothing", () => sale, (p) => priced(p, parseEther("0.0009")), ODD],
  ["more than there is", () => sale, (p) => priced(p, HIGHEST + parseEther("0.0001")), ODD],

  ["a signature of 5 KB", () => sale, (_, o) => (o.signature = `0x${"ab".repeat(5_000)}`), NOTHING],
  ["a signature that is a word", () => sale, (_, o) => (o.signature = "yes"), NOTHING],
  ["no signature field", () => sale, (_, o) => delete o.signature, NOTHING],
  ["an amount below zero", () => sale, (p) => (p.offer[0].startAmount = "-1"), NOTHING],
  ["an amount with a comma", () => sale, (p) => (p.consideration[0].startAmount = "1.5"), NOTHING],
  ["an amount that is not a number", () => sale, (p) => (p.consideration[0].startAmount = { toString: "1" }), NOTHING],
  ["a kind of thing that does not exist", () => sale, (p) => (p.offer[0].itemType = 9), NOTHING],
  ["a kind of thing as text", () => sale, (p) => (p.offer[0].itemType = "2x"), NOTHING],
  ["an address that is too short", () => sale, (p) => (p.offerer = "0x1234"), NOTHING],
  ["no counter", () => sale, (p) => delete p.counter, NOTHING],
  ["a counter no contract could hold", () => sale, (p) => (p.counter = TOO_BIG), NOTHING],
  ["a salt no contract could hold", () => sale, (p) => (p.salt = TOO_BIG), NOTHING],
  ["no list of what it asks for", () => sale, (p) => delete p.consideration, NOTHING],
];

describe("orders that are not", () => {
  it.each(table)("refuses %s", (_, order, bend, answer) => {
    expect(why(bent(order(), bend))).toBe(answer);
  });

  it("refuses what is no order at all", () => {
    for (const junk of [undefined, null, 5, "order", [], {}, [sale], { parameters: null }, { parameters: {}, signature: "0x" }, { parameters: sale.parameters }]) expect(why(junk)).toBe(NOTHING);
  });

  it("reads a price under the royalty of today, not of the day it was signed", () => {
    expect(() => readOrder(sale, { to: DAO, bps: 500 }, now)).toThrow(ROYALTY);
    expect(() => readOrder(sale, { to: BO, bps: 600 }, now)).toThrow(ROYALTY);
    expect(() => readOrder(bid, { to: DAO, bps: 700 }, now)).toThrow(ROYALTY);
  });
});
