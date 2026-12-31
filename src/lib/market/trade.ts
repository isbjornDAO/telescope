import { getOrderHash, ItemType, orderFromJson, OrderType, orderToJson, Seaport, SeaportError, Side, type AdvancedOrder, type CreateOrderInput, type OrderWithCounter } from "@opensea/seaport-js";
import { seaportAbi } from "@opensea/seaport-js/abi";
import { encodeFunctionData, erc20Abi, erc721Abi, isAddressEqual, parseAbi, parseEventLogs, zeroAddress, zeroHash, type Address, type Hash, type Hex, type PublicClient, type TransactionReceipt, type WalletClient } from "viem";
import { avalanche } from "viem/chains";
import { AT_ONCE, CHAIN_ID, PUPPETS, SEAPORT, STEP, WAVAX } from "./config";
import { avax } from "./money";
import { listingOrder, offerOrder, readOrder, shareOf } from "./orders";
import { nameOf } from "./puppets";
import type { Kind, MarketView, Price, Royalty } from "./types";

/**
 * Trading, from the button to the receipt, in the visitor's browser.
 *
 * It is big, so it is only ever loaded with `await import("@/lib/market/trade")`
 * once somebody presses a button. It does not trust the shop's server with
 * anybody's money: what gets paid is worked out from the signed order itself
 * and from what this browser reads on the chain. Every payment goes through
 * `pay` and every signature through `sign`, so no trade can skip their checks.
 */

const ZERO = BigInt(0);
const ONE = BigInt(1);
/** After this many milliseconds a payment is called late, so nobody stares at a wheel. */
const LATE = 15_000;
/** After this we stop looking. By then the wallet knows more than we do. */
const GIVE_UP = 10 * 60_000;
/** More than setting money aside or allowing a swap ever takes. Only used to see beforehand that the fees can be paid. */
const SMALL_PAYMENT = BigInt(80_000);

const wavaxAbi = parseAbi(["function deposit() payable", "function withdraw(uint256 amount)"]);
const royaltyAbi = parseAbi(["function royaltyInfo(uint256 id, uint256 price) view returns (address, uint256)"]);

/** One question for the wallet. */
export interface Step {
  ask: "buy" | "aside" | "allow" | "allow-all" | "offer" | "price" | "down" | "all-down" | "yes" | "back";
  /** The money it is about. */
  wei?: bigint;
  /** How many prices it is about. */
  count?: number;
  /** How many of those are offers, when something old comes down. */
  offers?: number;
}

/** What a payment should have done once it arrives. */
interface Goal {
  /** Who should own which puppet. */
  puppet?: { id: number; to: Address };
  /** What should have come in, in wei. */
  gets?: string;
  /** Prices that should be gone. */
  gone?: Hash[];
}

/** A payment on its way. Plain data, so it can be kept through a reload. */
export interface Payment extends Goal {
  tx: Hash;
  me: Address;
}

/** Where a trade is, for the window. */
export interface Progress {
  /** Every question the wallet gets, in order. Empty until we know. */
  steps: Step[];
  /** The one it is at. */
  at: number;
  /** Whose turn it is: ours to check, the wallet's to change network, the wallet's to answer, or the chain's. */
  turn: "us" | "network" | "wallet" | "chain";
  payment?: Payment;
  late?: boolean;
}

export interface Trader {
  /** Asks the person. */
  wallet: WalletClient;
  /** Reads Avalanche, whatever network the wallet is on. */
  chain: PublicClient;
  me: Address;
  tell?: (now: Progress) => void;
  /** True once nobody is looking any more. What was sent is seen through, and nothing new is asked. */
  left?: () => boolean;
}

export interface Done {
  /** The receipt. None when all it took was a signature. */
  tx?: Hash;
  /** Prices that stand because of this. */
  prices?: Price[];
  /** What came in, in wei. */
  gets?: string;
  /** Settles once the shop has heard, or we gave up telling it. It never fails: the trade is done either way. */
  told?: Promise<unknown>;
}

const UNCHANGED = "Nothing has changed.";
const UNPAID = "Nothing was paid.";

/** Why a trade ended early, in a plain sentence or two. `no` means the person said no in their wallet, or left. That is not an error. */
export class Stop extends Error {
  /** `drastic`: the way out is to take everything down, and the window offers that. */
  constructor(message: string, readonly no = false, readonly tx?: Hash, readonly drastic = false) {
    super(message);
    this.name = "Stop";
  }
}

/** An end that is nobody's fault. There is only something to say when things are not as they were. */
const quietly = (sofar: string) => new Stop([UNCHANGED, UNPAID].includes(sofar) ? "" : sofar, true);

class ShopError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ShopError";
  }
}

/** One trade while it runs. */
interface Trip extends Trader {
  steps: Step[];
  at: number;
  /** What is true at this moment, said when it ends early. */
  sofar: string;
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const sum = (all: bigint[]) => all.reduce((n, x) => n + x, ZERO);
const inGroups = <T>(all: T[], size: number) => Array.from({ length: Math.ceil(all.length / size) }, (_, i) => all.slice(i * size, (i + 1) * size));
const say = (t: Trip, turn: Progress["turn"], more: Partial<Progress> = {}) => t.tell?.({ steps: t.steps, at: t.at, turn, ...more });

/** Every trade runs in here, so whatever goes wrong leaves as plain words. */
const trade = <Terms>(run: (t: Trip, terms: Terms) => Promise<Done>, sofar = UNCHANGED) => async (trader: Trader, terms: Terms): Promise<Done> => {
  const t: Trip = { ...trader, steps: [], at: 0, sofar };
  try {
    say(t, "us");
    return await run(t, terms);
  } catch (error) {
    throw inWords(error, t.sofar);
  }
};

/* ── The trades ── */

/** Pays the price the person saw, and nothing else. */
export const buy = trade(async (t, { seen }: { seen: Price }) => {
  const id = seen.id ?? 0;
  const price = BigInt(seen.price);
  t.steps = [{ ask: "buy", wei: price }];
  const [now, royalty, owner, have] = await Promise.all([clock(t), royaltyOf(t), ownerOf(t, id), t.chain.getBalance({ address: t.me }), openShop()]);
  if (same(owner, t.me)) throw new Stop("This puppet is already yours.");
  if (!same(owner, seen.maker)) throw new Stop(`It just went to somebody else. ${UNPAID}`);
  const order = await behind(seen, royalty, now);
  if (have < price) throw tooDear(price, have);
  const { actions } = await exchange(t).fulfillOrder({ order, account: account(t) });
  const { transactionMethods: payment } = actions[actions.length - 1];
  // One payment of exactly the price, and no permission of any kind.
  if (actions.length !== 1) throw swapped();
  const call = toSeaport(payment.buildTransaction(), price);
  await payment.simulate();

  // Whoever had it before would have it up for the old price again, the moment it is back and the swap is allowed.
  const old = await signedByMe(t, (o) => o.kind === "listing" && o.id === id);
  t.steps = [...downFirst(old), ...t.steps];
  await feesFor(t, t.steps.length, price);
  await takeDownFirst(t, old, UNPAID);
  return payAndTell(t, call, { puppet: { id, to: t.me } });
}, UNPAID);

/**
 * Puts one or many up for sale at one price, or changes the price of what is
 * already for sale. A signed price can be paid until it ends or is cancelled,
 * so whatever would undercut the new one is taken down first. That goes for
 * old prices that sleep as well: they wake up when the swap is allowed again,
 * and allowing every swap at once wakes them all.
 */
export const sell = trade(async (t, { ids, price, days, view }: { ids: number[]; price: bigint; days: number; view: MarketView }) => {
  const one = ids.length === 1;
  const [now, royalty, owners, allowed] = await Promise.all([clock(t), royaltyOf(t), Promise.all(ids.map((id) => ownerOf(t, id))), maySwap(t, ids), openShop()]);
  sameShare(view, royalty);
  const lost = ids.filter((_, i) => !same(owners[i], t.me));
  if (lost.length) throw new Stop(`${lost.map(nameOf).join(", ")} ${lost.length === 1 ? "is" : "are"} not yours any more.`);
  const ends = Math.floor(now / 1000) + days * 86_400;
  const these = (o: { kind: Kind; id: number | null }) => o.kind === "listing" && o.id !== null && ids.includes(o.id);
  // One yes to every swap wakes every old price of mine at once, also of puppets this is not about.
  const wakes = !allowed && !one;
  const mine = await signedByMe(t, (o) => o.kind === "listing" && (wakes || these(o)), view.listings.filter(these));
  const cheaper = mine.filter((o) => these(o) && (o.price < price || (o.price === price && o.endsAt > ends)));
  const old = [...cheaper, ...(wakes ? await asleep(t, mine.filter((o) => !these(o))) : [])];

  const batches = inGroups(ids, AT_ONCE);
  t.steps = [...downFirst(old), ...(allowed ? [] : [{ ask: one ? ("allow" as const) : ("allow-all" as const) }]), ...batches.map((b) => ({ ask: "price" as const, count: b.length }))];
  await feesFor(t, t.steps.length - batches.length);
  await takeDownFirst(t, old, one ? "The old price is down, and there is no new one yet." : "The old prices are down, and there are no new ones yet.");
  if (!allowed) {
    await pay(t, { to: PUPPETS, data: one ? encodeFunctionData({ abi: erc721Abi, functionName: "approve", args: [SEAPORT, BigInt(ids[0])] }) : encodeFunctionData({ abi: erc721Abi, functionName: "setApprovalForAll", args: [SEAPORT, true] }) });
    if (!old.length) t.sofar = one ? "It is not for sale yet." : "They are not for sale yet.";
  }

  const prices: Price[] = [];
  for (const batch of batches) {
    // The old price could still be paid until it was down.
    if (t.at && (await Promise.all(batch.map((id) => ownerOf(t, id)))).some((owner) => !same(owner, t.me))) throw new Stop("It was sold just now, for the price it had.");
    prices.push(...(await sign(t, { kind: "listing", ids: batch, price, royalty }, batch.map((id) => listingOrder(id, { maker: t.me, price, royalty, days, now })))));
    t.sofar = `${prices.length} are for sale now, the other ${ids.length - prices.length} not yet.`;
  }
  return { prices };
});

/** Offers money for one puppet, or for any when `id` is null. It stays in their own wallet until somebody says yes. */
export const offer = trade(async (t, { id, price, days, view }: { id: number | null; price: bigint; days: number; view: MarketView }) => {
  const fresh = openShop();
  const [now, royalty, owner, others, saved, allowed, have, mine] = await Promise.all([
    clock(t), royaltyOf(t), id === null ? null : ownerOf(t, id), myOffers(t, view, fresh), savedBy(t, t.me), allowedBy(t, t.me), t.chain.getBalance({ address: t.me }),
    signedByMe(t, (o) => o.kind === "offer" || id === null || o.id === id),
    fresh,
  ]);
  if (same(owner, t.me)) throw new Stop("This puppet is yours.");
  // A yes brings a puppet in, and money set aside counts for every offer of mine. What sleeps would stand again without anybody asking.
  const old = [...(await asleep(t, mine.filter((o) => o.kind === "listing"))), ...unpaid(mine, saved, allowed)];
  // Every offer has to be good for its money at the same time, so this one comes on top of the others that stay.
  const need = sum(others.filter((o) => !old.some((gone) => same(gone.hash, o.hash))).map((o) => o.price)) + price;
  const missing = need > saved ? need - saved : ZERO;
  t.steps = [...downFirst(old), ...(missing ? [{ ask: "aside" as const, wei: missing }] : []), ...(allowed < need ? [{ ask: "allow" as const, wei: need }] : []), { ask: "offer", wei: price }];
  if (have < missing) throw tooDear(missing, have);
  await feesFor(t, t.steps.length - 1, missing);
  await takeDownFirst(t, old, "What you signed before is down, and nobody has your offer yet.");

  if (missing) {
    await pay(t, { to: WAVAX, data: encodeFunctionData({ abi: wavaxAbi, functionName: "deposit" }), value: missing });
    t.sofar = "The money is set aside in your own wallet, and nobody has your offer yet.";
  }
  if (allowed < need) await pay(t, { to: WAVAX, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [SEAPORT, need] }) });
  return { prices: await sign(t, { kind: "offer", ids: [id], price, royalty }, [offerOrder(id, { maker: t.me, price, royalty, days, now })]) };
});

/** Says yes to an offer: they get puppet `id`, and its owner gets the money, in the kind that can wait. */
export const sayYes = trade(async (t, { seen, id, view }: { seen: Price; id: number; view: MarketView }) => {
  const price = BigInt(seen.price);
  const [now, royalty, owner, allowed, theirs, theyAllow, saved, mayUse] = await Promise.all([clock(t), royaltyOf(t), ownerOf(t, id), maySwap(t, [id]), savedBy(t, seen.maker), allowedBy(t, seen.maker), savedBy(t, t.me), allowedBy(t, t.me), openShop()]);
  sameShare(view, royalty);
  if (!same(owner, t.me)) throw new Stop("This puppet is not yours any more.");
  if (seen.id !== null && seen.id !== id) throw swapped();
  const gets = price - shareOf(price, royalty);
  const order = await behind(seen, royalty, now);
  if (theirs < price || theyAllow < price || !(await isGood(t, order))) throw new Stop(`This offer is gone. The money is no longer there. ${UNCHANGED}`);

  // Once the puppet is gone its prices only sleep, and would stand again if it ever came back. The money that
  // comes in would count for old offers of mine in the same way. So both come down before the yes.
  const mine = await signedByMe(t, (o) => o.kind === "offer" || o.id === id, view.listings.filter((l) => l.id === id));
  const old = [...mine.filter((o) => o.kind === "listing"), ...unpaid(mine, saved, mayUse)];
  t.steps = [...downFirst(old), ...(allowed ? [] : [{ ask: "allow" as const }]), { ask: "yes", wei: gets }];
  if (t.steps.length > 1) await feesFor(t, t.steps.length);
  await takeDownFirst(t, old, "The puppet is still yours, and it is not for sale now.");
  if (!allowed) {
    await pay(t, { to: PUPPETS, data: encodeFunctionData({ abi: erc721Abi, functionName: "approve", args: [SEAPORT, BigInt(id)] }) });
    t.sofar = "The puppet is still yours.";
  }
  const swap = answering(t, order, id, gets);
  await dryRun(t, () => swap.simulate());
  return payAndTell(t, toSeaport(swap.buildTransaction()), { puppet: { id, to: seen.maker }, gets: gets.toString() });
});

/** Takes a puppet off sale: every price of it that could still be paid. */
export const takeDown = trade(async (t, { id, view }: { id: number; view?: MarketView }) => takeBack(t, (o) => o.kind === "listing" && o.id === id, view?.listings.filter((l) => l.id === id)));

/** Takes one offer back. */
export const takeOfferBack = trade(async (t, { seen }: { seen: Price }) => takeBack(t, (o) => o.kind === "offer" && same(o.hash, seen.hash), [seen]));

/** Takes down what sleeps: prices of puppets that are elsewhere or may not be swapped, and offers with no money behind them. All of it would stand again later. */
export const takeOldDown = trade<void>(async (t) => {
  const [mine, saved, allowed] = await Promise.all([signedByMe(t, () => true), savedBy(t, t.me), allowedBy(t, t.me)]);
  return takeThese(t, [...(await asleep(t, mine.filter((o) => o.kind === "listing"))), ...unpaid(mine, saved, allowed)]);
});

/** Takes every price and every offer back at once. It asks nothing of the shop, so it works when nothing else does. */
export const takeAllDown = trade<void>(async (t) => {
  t.steps = [{ ask: "all-down" }];
  return payAndTell(t, toSeaport(exchange(t).bulkCancelOrders({ account: account(t) }).buildTransaction()));
});

/** Turns money that waits back into plain AVAX, as far as no standing offer counts on it, and never more than `most`. */
export const moneyBack = trade(async (t, { most, view }: { most?: bigint; view: MarketView }) => {
  // When the shop is silent, what the window knew has to do. Nobody waits for us to get at their own money.
  const [saved, promised] = await Promise.all([savedBy(t, t.me), myOffers(t, view).then((mine) => sum(mine.map((o) => o.price)), () => sum(view.offers.filter((o) => same(o.maker, t.me)).map((o) => BigInt(o.price))))]);
  const free = saved > promised ? saved - promised : ZERO;
  const amount = most !== undefined && most < free ? most : free;
  if (!amount) throw new Stop(saved ? "All of it is promised to your offers. Take an offer back first." : "There is nothing left to take back.");
  t.steps = [{ ask: "back", wei: amount }];
  return { ...(await pay(t, { to: WAVAX, data: encodeFunctionData({ abi: wavaxAbi, functionName: "withdraw", args: [amount] }) })), gets: amount.toString() };
});

/** Picks up a payment that was on its way when the page was reloaded. It only looks, so it needs no wallet. */
export const follow = (trader: Omit<Trader, "wallet" | "left">, payment: Payment) =>
  trade(async (t, of: Payment) => {
    const done = await arrive(t, of);
    return { ...done, told: tellShop(done.tx) };
  })({ ...trader, wallet: undefined as never }, payment);

/* ── Asking the wallet ── */

const account = (t: Trip) => (same(t.wallet.account?.address, t.me) ? t.wallet.account! : t.me);

/** Seaport, OpenSea's open-source exchange. The library builds orders and payments; what may be sent is decided here. */
const exchange = (t: Trip) => new Seaport({ publicClient: t.chain, walletClient: t.wallet, seaportAddress: SEAPORT, balanceAndApprovalChecksOnOrderCreation: false });

/** Before every question: somebody is still looking, it is still their account, and the wallet is on Avalanche. */
async function ready(t: Trip) {
  if (t.left?.()) throw quietly(t.sofar);
  const accounts = await t.wallet.getAddresses();
  if (!accounts.some((a) => same(a, t.me))) throw new Stop(`Your wallet is on another account now. ${t.sofar} Go back to the first one, then try again.`);
  const there = async () => (await t.wallet.getChainId()) === CHAIN_ID;
  if (await there()) return;
  say(t, "network");
  // Many wallets do not know a network until they are told about it.
  for (const ask of [() => t.wallet.switchChain({ id: CHAIN_ID }), () => t.wallet.addChain({ chain: avalanche }), () => t.wallet.switchChain({ id: CHAIN_ID })]) {
    const went = await ask().then(() => true, (error) => {
      if (saidNo(error)) throw error;
      return false;
    });
    // A wallet that said yes can take a moment to get there.
    for (let i = went ? 15 : 1; i > 0; i--) {
      if (await there()) return;
      await pause(200);
    }
  }
  throw new Stop(`Your wallet is on another network. ${t.sofar} Choose Avalanche in it, then try again.`);
}

interface Call {
  to: Address;
  data: Hex;
  value?: bigint;
}

/** One payment: a dry run, the wallet's question, and then waiting until it has done what it was for. */
async function pay(t: Trip, { to, data, value = ZERO }: Call, goal: Goal = {}): Promise<Done & { tx: Hash }> {
  const [have, each] = await Promise.all([t.chain.getBalance({ address: t.me }), t.chain.getGasPrice()]);
  if (have < value) throw tooDear(value, have);
  // With a little room, because the real one can take slightly more work. What is not used is not paid.
  const gas = ((await dryRun(t, () => t.chain.estimateGas({ account: t.me, to, data, value }))) * BigInt(6)) / BigInt(5);
  if (have < value + gas * each) throw tooDear(value, have, true);
  await ready(t);
  say(t, "wallet");
  const tx = await t.wallet.sendTransaction({ account: account(t), chain: avalanche, to, data, value, gas });
  const done = await arrive(t, { tx, me: t.me, ...goal });
  t.at++;
  say(t, "us");
  return done;
}

/** A payment that changes what stands in the shop. */
async function payAndTell(t: Trip, call: Call, goal?: Goal): Promise<Done> {
  const done = await pay(t, call, goal);
  return { ...done, told: tellShop(done.tx) };
}

/** What the library built goes to Seaport and carries exactly this much, or it is not sent. */
function toSeaport(call: { to: Address; data: Hex; value: bigint; authorizationList?: unknown }, value = ZERO): Call {
  if (!same(call.to, SEAPORT) || call.value !== value || call.authorizationList) throw swapped();
  return { to: SEAPORT, data: call.data, value };
}

/** Cancels orders of mine, fifty to a payment, so that a wallet with hundreds never builds one too big to arrive. */
async function cancel(t: Trip, orders: Mine[]): Promise<Done> {
  let done: Done = {};
  const told: Done["told"][] = [];
  for (const group of inGroups(orders, AT_ONCE)) {
    done = await payAndTell(t, toSeaport(exchange(t).cancelOrders(group.map((o) => o.order.parameters), { account: account(t) }).buildTransaction()), { gone: group.map((o) => o.hash) });
    told.push(done.told);
    t.sofar = "Some of it is down, and the rest is not yet.";
  }
  return { ...done, told: Promise.all(told) };
}

/** A whole trade of nothing but that. */
const takeBack = async (t: Trip, which: (o: Told) => boolean, shown?: Price[]): Promise<Done> => takeThese(t, await signedByMe(t, which, shown));
async function takeThese(t: Trip, orders: Mine[]): Promise<Done> {
  // Nothing left to take back: it ended or was sold in the meantime.
  if (!orders.length) return {};
  t.steps = downFirst(orders);
  return cancel(t, orders);
}

const downFirst = (old: Mine[]): Step[] => inGroups(old, AT_ONCE).map((group) => ({ ask: "down" as const, count: group.length, offers: group.filter((o) => o.kind === "offer").length }));
async function takeDownFirst(t: Trip, old: Mine[], sofar: string) {
  if (!old.length) return;
  await cancel(t, old);
  t.sofar = sofar;
}

/** One signature under one or more prices. They are read back before the wallet sees them, and then go to the shop. */
async function sign(t: Trip, terms: { kind: Kind; ids: (number | null)[]; price: bigint; royalty: Royalty }, orders: CreateOrderInput[]): Promise<Price[]> {
  const from = { account: account(t) };
  const asked = orders.length === 1 ? await exchange(t).createOrder(orders[0], from) : await exchange(t).createBulkOrders(orders, from);
  const last = asked.actions[asked.actions.length - 1];
  const written = last.type === "create" ? [last.orderComponents] : last.type === "createBulk" ? last.orderComponents : [];
  const now = await clock(t);
  const right = written.map((parameters, i) => {
    const read = readOrder(orderToJson({ parameters, signature: "0x" }), terms.royalty, now);
    return read.kind === terms.kind && read.id === terms.ids[i] && read.price === terms.price.toString() && same(read.maker, t.me);
  });
  if (asked.actions.length !== 1 || right.length !== terms.ids.length || right.includes(false)) throw swapped();

  await ready(t);
  say(t, "wallet");
  const answer = await asked.executeAllActions();
  say(t, "us");
  const signed: OrderWithCounter[] = Array.isArray(answer) ? answer : [answer];
  writeDown(signed);
  // Right after a payment of ours the shop can be a block behind, and say no to what is true by now.
  const { prices } = await insist(() => shop<{ prices: Price[] }>("/orders", { orders: signed.map(orderToJson) }), [1_000, 3_000], t.at > 0).catch((error) => {
    if (error instanceof ShopError && error.status < 500 && error.status !== 429) throw error;
    // Silence is not a no: the shop may have it all the same.
    throw new Stop(`The shop did not answer, so nobody knows whether your ${terms.kind === "listing" ? "price" : "offer"} is out. Reload the page and look.`);
  });
  if (!signed.every((o) => prices?.some((p) => same(p.hash, getOrderHash(o.parameters))))) throw new Stop(`The shop did not take it. ${t.sofar} Try again in a moment.`);
  t.at++;
  return prices;
}

/** Waits for a payment, and makes sure of what it did before anybody is told. */
async function arrive(t: Trip, payment: Payment): Promise<Done & { tx: Hash }> {
  say(t, "chain", { payment });
  const late = setTimeout(() => say(t, "chain", { payment, late: true }), LATE);
  const end = Date.now() + GIVE_UP;
  try {
    for (;;) {
      let why = "";
      const receipt = await t.chain.waitForTransactionReceipt({ hash: payment.tx, timeout: 60_000, onReplaced: (r) => { why = r.reason; } }).catch(() => null);
      if (receipt) {
        const tx = receipt.transactionHash;
        // Sped up in the wallet, it is the same payment under a new name. Anything else there means it was stopped.
        if (why && why !== "repriced") throw new Stop(`You stopped this payment in your wallet. ${t.sofar}`, false, tx);
        await didIt(t, payment, receipt);
        return { tx, gets: payment.gets };
      }
      // It is out there, so whatever goes wrong with looking, we look again. It is never sent again.
      if (Date.now() > end) throw new Stop("This payment has still not arrived. Look in your wallet: you can speed it up or stop it there.", false, payment.tx);
      await pause(1_000);
    }
  } finally {
    clearTimeout(late);
  }
}

/** A receipt says that a payment ran. This says that it did its work. */
async function didIt(t: Trip, { me, puppet, gets, gone }: Payment, { status, logs, blockNumber, transactionHash: tx }: TransactionReceipt) {
  /** The next answer can come from a node that has not seen this block yet. Null when none of them knows. */
  const owner = async () => {
    for (let tries = 0; puppet && tries < 8; tries++) {
      const who = await t.chain.readContract({ address: PUPPETS, abi: erc721Abi, functionName: "ownerOf", args: [BigInt(puppet.id)], blockNumber }).catch(() => null);
      if (who) return who;
      await pause(500);
    }
    return null;
  };
  if (status !== "success") {
    const who = puppet && same(puppet.to, me) && (await owner());
    throw new Stop(`${who && !same(who, me) ? "Somebody else was first, or the price was taken down." : "That did not go through."} Only the small network fee was spent.`, false, tx);
  }
  if (puppet) {
    const moved = parseEventLogs({ abi: erc721Abi, eventName: "Transfer", logs }).some((l) => same(l.address, PUPPETS) && l.args.tokenId === BigInt(puppet.id) && same(l.args.to, puppet.to));
    const who = moved && (await owner());
    if (!moved || (who && !same(who, puppet.to))) throw new Stop("The payment arrived, but the puppet did not move. Look at the receipt.", false, tx);
  }
  if (gets) {
    const came = parseEventLogs({ abi: erc20Abi, eventName: "Transfer", logs }).filter((l) => same(l.address, WAVAX) && same(l.args.to, me));
    if (sum(came.map((l) => l.args.value)) < BigInt(gets)) throw new Stop("The payment arrived, but not all of your money did. Look at the receipt.", false, tx);
  }
  if (gone) {
    const down = parseEventLogs({ abi: seaportAbi, eventName: "OrderCancelled", logs }).map((l) => l.args.orderHash.toLowerCase());
    if (gone.some((hash) => !down.includes(hash.toLowerCase() as Hash))) throw new Stop("Not every price came down. Try again, or take everything down.", false, tx);
  }
}

/** A dry run right after a payment of ours can reach a node that has not seen that payment yet, so it gets a few more chances. */
async function dryRun<T>(t: Trip, run: () => Promise<T>): Promise<T> {
  for (let more = t.at ? 5 : 0; ; more--) {
    try {
      return await run();
    } catch (error) {
      if (!more) throw error;
      await pause(700);
    }
  }
}

/* ── Orders ── */

/** What a price says about itself, whoever tells it. */
interface Told {
  hash: Hash;
  kind: Kind;
  id: number | null;
  price: bigint;
  endsAt: number;
}

/** An order of mine, as its own words tell it. */
interface Mine extends Told {
  order: OrderWithCounter;
}

const swapped = () => new Stop(`The shop gave back something else than you saw. ${UNPAID} Reload the page and look again.`);

/** What the window said Isbjorn gets has to be what the puppets' own contract asks. */
function sameShare({ royalty: shown }: MarketView, real: Royalty) {
  if (!same(shown?.to, real.to) || shown?.bps !== real.bps) throw new Stop("What Isbjorn gets has changed. Reload the page and look again.");
}

/** The order behind a price, only if it is exactly the one the person saw. */
async function behind(seen: Price, royalty: Royalty, now: number): Promise<OrderWithCounter> {
  const raw = seen.endsAt * 1000 > now && (await fetchOrder(seen.hash));
  if (!raw) throw new Stop(seen.kind === "listing" ? `It is not for sale for this price any more. ${UNPAID}` : `This offer is gone. ${UNCHANGED}`);
  let read;
  try {
    read = readOrder(raw, royalty, now);
  } catch {
    throw swapped();
  }
  if (!same(read.hash, seen.hash) || read.kind !== seen.kind || read.id !== seen.id || read.price !== seen.price || !same(read.maker, seen.maker)) throw swapped();
  return read.order;
}

/** An order by its name, as the shop hands it over. Null when it does not stand any more. */
const fetchOrder = (hash: Hash): Promise<unknown> =>
  shop<{ order: unknown }>(`/orders/${hash}`).then(({ order }) => order ?? null, (error) => {
    if (error instanceof ShopError && error.status === 404) return null;
    throw error;
  });

/** Reads an order of mine. The shop hands it over, so it has to be mine, and the one with the right name when there is one. */
function readMine(t: Trip, raw: unknown, name?: Hash): Mine {
  let order: OrderWithCounter;
  try {
    order = orderFromJson(raw as Parameters<typeof orderFromJson>[0]);
  } catch {
    throw swapped();
  }
  const { offerer, offer, consideration, endTime } = order.parameters;
  const hash = getOrderHash(order.parameters) as Hash;
  if (!same(offerer, t.me) || (name && !same(name, hash))) throw swapped();
  const kind: Kind = offer[0]?.itemType === ItemType.ERC721 ? "listing" : "offer";
  const puppet = kind === "listing" ? offer[0] : consideration[0];
  if (!puppet || !offer[0]) throw swapped();
  const price = kind === "listing" ? sum(consideration.map((c) => c.startAmount)) : offer[0].startAmount;
  return { hash, kind, id: puppet.itemType === ItemType.ERC721 ? Number(puppet.identifierOrCriteria) : null, price, endsAt: Number(endTime), order };
}

const LOST = "The shop has lost a price this page shows as yours. Reload the page. If that does not help, take everything down.";

/**
 * What I signed that the chain would still honour, as far as `which` asks for
 * it. Also what nobody can pay at this moment: such a price only sleeps, and
 * wakes up when the puppet is back or the swap is allowed again. The shop
 * leaves the signatures out, so the list is no use to anybody else.
 *
 * The shop's list is not taken on trust. What this browser signed itself is
 * added from its own notes, and what the window showed as mine (`shown`) has
 * to be found as well, or everything stops.
 */
async function signedByMe(t: Trip, which: (o: Told) => boolean, shown: Price[] = []): Promise<Mine[]> {
  const { orders } = await shop<{ orders: unknown[] }>(`/orders?of=${t.me}`);
  const all = new Map<string, Mine>();
  for (const o of [...writtenBy(t), ...orders.map((raw) => readMine(t, raw))]) all.set(o.hash.toLowerCase(), o);
  // Asked for by name, when the list leaves it out.
  const missing: Told[] = [];
  for (const p of shown.filter((p) => same(p.maker, t.me) && !all.has(p.hash.toLowerCase()))) {
    const raw = await fetchOrder(p.hash).catch(() => null);
    if (raw) all.set(p.hash.toLowerCase(), readMine(t, raw, p.hash));
    else missing.push({ ...p, price: BigInt(p.price) });
  }
  const wanted = [...Array.from(all.values()), ...missing].filter(which);
  if (!wanted.length) return [];
  const [now, counter, ...states] = await Promise.all([
    clock(t),
    t.chain.readContract({ address: SEAPORT, abi: seaportAbi, functionName: "getCounter", args: [t.me] }),
    ...wanted.map((o) => t.chain.readContract({ address: SEAPORT, abi: seaportAbi, functionName: "getOrderStatus", args: [o.hash] })),
  ]);
  const live = wanted.filter((o, i) => {
    const [, cancelled, filled] = states[i];
    return !cancelled && !filled && o.endsAt * 1000 > now && (!("order" in o) || (o as Mine).order.parameters.counter === counter);
  });
  cross(wanted.filter((o) => !live.includes(o)));
  // It stands as far as the chain can tell, and nobody has the order to take it down with.
  if (live.some((o) => !("order" in o))) throw new Stop(LOST, false, undefined, true);
  return live as Mine[];
}

/** My prices that nobody can pay right now: the puppet is elsewhere, or Seaport may not move it. They stand again the moment that changes. */
async function asleep(t: Trip, prices: Mine[]): Promise<Mine[]> {
  const ids = Array.from(new Set(prices.map((o) => o.id ?? 0)));
  if (!ids.length) return [];
  const [all, owners, allowed] = await Promise.all([
    maySwapAll(t),
    Promise.all(ids.map((id) => ownerOf(t, id))),
    Promise.all(ids.map((id) => t.chain.readContract({ address: PUPPETS, abi: erc721Abi, functionName: "getApproved", args: [BigInt(id)] }))),
  ]);
  const awake = ids.filter((_, i) => same(owners[i], t.me) && (all || same(allowed[i], SEAPORT)));
  return prices.filter((o) => !awake.includes(o.id ?? 0));
}

/** My offers that have no money behind them right now. They count again the moment money is set aside. */
const unpaid = (mine: Mine[], saved: bigint, allowed: bigint) => mine.filter((o) => o.kind === "offer" && (saved < o.price || allowed < o.price));

/* ── What this browser signed ── */

/**
 * Every order signed here is written down in this browser, without its
 * signature. The shop keeps the list people trade from. Should it ever lose a
 * row, that price would still stand on the chain with nobody showing it, and
 * with these notes the next change on this device still finds it and takes it
 * down.
 */
const NOTES = "telescope-shop-signed";
const MOST_NOTES = 1_500;

function notes(): unknown[] {
  try {
    const all = JSON.parse(localStorage.getItem(NOTES) ?? "[]");
    return Array.isArray(all) ? all : [];
  } catch {
    return [];
  }
}

function keepNotes(all: unknown[]) {
  try {
    if (all.length) localStorage.setItem(NOTES, JSON.stringify(all.slice(-MOST_NOTES)));
    else localStorage.removeItem(NOTES);
  } catch {
    // Nowhere to write. Then the shop's list has to do.
  }
}

const nameOfNote = (raw: unknown): string | null => {
  try {
    return getOrderHash(orderFromJson(raw as Parameters<typeof orderFromJson>[0]).parameters).toLowerCase();
  } catch {
    return null;
  }
};

/** Adds what was just signed, and drops what has ended since. */
const writeDown = (signed: OrderWithCounter[]) =>
  keepNotes([...notes().filter((raw) => Number((raw as { parameters?: { endTime?: unknown } } | null)?.parameters?.endTime) * 1000 > Date.now()), ...signed.map((o) => orderToJson({ ...o, signature: "0x" }))]);

/** The notes that are this wallet's. Anything unreadable in there is skipped: a browser's storage is nobody's word. */
const writtenBy = (t: Trip): Mine[] =>
  notes().flatMap((raw) => {
    try {
      return [readMine(t, raw)];
    } catch {
      return [];
    }
  });

/** Crosses out what is over for good. */
function cross(over: Told[]) {
  if (!over.length) return;
  const gone = over.map((o) => o.hash.toLowerCase());
  const all = notes();
  const left = all.filter((raw) => !gone.includes(nameOfNote(raw) ?? ""));
  if (left.length !== all.length) keepNotes(left);
}

function strictly(raw: unknown, royalty: Royalty, now: number) {
  try {
    return readOrder(raw, royalty, now);
  } catch {
    return null;
  }
}

/** My standing offers. Each one is proven by my own signature, so nobody can talk me into setting more aside. */
async function myOffers(t: Trip, view: MarketView, fresh: Promise<MarketView | null> = shop<MarketView>("")): Promise<{ hash: Hash; price: bigint }[]> {
  const [now, royalty, latest] = await Promise.all([clock(t), royaltyOf(t), fresh]);
  const hashes = [view, latest].flatMap((v) => v?.offers ?? []).filter((o) => same(o.maker, t.me)).map((o) => o.hash);
  const offers = await Promise.all(
    hashes.filter((hash, i) => hashes.indexOf(hash) === i).map(async (hash) => {
      const raw = await fetchOrder(hash);
      // Read as strictly as the shop does: an offer, mine, and the one by that name. Anything else counts for nothing.
      const mine = raw ? strictly(raw, royalty, now) : null;
      return mine?.kind === "offer" && same(mine.maker, t.me) && same(mine.hash, hash) && (await isGood(t, mine.order)) ? [{ hash, price: BigInt(mine.price) }] : [];
    }),
  );
  return offers.flat();
}

/** Seaport's own word on an order: really signed, not cancelled, not used up. It is only asked, never sent. */
const isGood = (t: Trip, { parameters, signature }: OrderWithCounter): Promise<boolean> =>
  t.chain
    .simulateContract({ address: SEAPORT, abi: seaportAbi, functionName: "validate", args: [[{ parameters: { ...parameters, totalOriginalConsiderationItems: BigInt(parameters.consideration.length) }, signature }]], account: zeroAddress })
    .then(({ result }) => result, (error) => {
      if (named(error, "ContractFunctionRevertedError")) return false;
      throw error;
    });

/** Their signed offer, and an order of mine that answers it, settled against each other in one step. Mine needs no signature, because I am the one who sends it. */
function answering(t: Trip, { parameters: p, signature }: OrderWithCounter, id: number, gets: bigint) {
  const whole = { numerator: ONE, denominator: ONE, extraData: "0x" as Hex };
  const theirs: AdvancedOrder = { parameters: { ...p, totalOriginalConsiderationItems: BigInt(p.consideration.length) }, signature, ...whole };
  const answer: AdvancedOrder = {
    parameters: {
      offerer: t.me,
      zone: zeroAddress,
      zoneHash: zeroHash,
      conduitKey: zeroHash,
      orderType: OrderType.FULL_OPEN,
      startTime: p.startTime,
      endTime: p.endTime,
      salt: ZERO,
      offer: [{ itemType: ItemType.ERC721, token: PUPPETS, identifierOrCriteria: BigInt(id), startAmount: ONE, endAmount: ONE }],
      consideration: [{ itemType: ItemType.ERC20, token: WAVAX, identifierOrCriteria: ZERO, startAmount: gets, endAmount: gets, recipient: t.me }],
      totalOriginalConsiderationItems: ONE,
    },
    signature: "0x",
    ...whole,
  };
  const at = (order: number, item: number) => ({ orderIndex: BigInt(order), itemIndex: BigInt(item) });
  const any = p.consideration[0].itemType === ItemType.ERC721_WITH_CRITERIA;
  return exchange(t).matchAdvancedOrders({
    orders: [theirs, answer],
    criteriaResolvers: any ? [{ orderIndex: ZERO, side: Side.CONSIDERATION, index: ZERO, identifier: BigInt(id), criteriaProof: [] }] : [],
    fulfillments: [
      // Their money to me and to Isbjorn, my puppet to them.
      { offerComponents: [at(0, 0)], considerationComponents: [at(1, 0)] },
      ...p.consideration.slice(1).map((_, i) => ({ offerComponents: [at(0, 0)], considerationComponents: [at(0, i + 1)] })),
      { offerComponents: [at(1, 0)], considerationComponents: [at(0, 0)] },
    ],
    recipient: t.me,
    account: account(t),
  });
}

/* ── Reading the chain ── */

/** The chain's own time in milliseconds. A phone's clock can be a day off, and the end of a price must not be. */
const clock = async (t: Trip) => Number((await t.chain.getBlock()).timestamp) * 1000;
const ownerOf = (t: Trip, id: number) => t.chain.readContract({ address: PUPPETS, abi: erc721Abi, functionName: "ownerOf", args: [BigInt(id)] });
/** AVAX somebody keeps in the form that can wait for a yes, and how much of it Seaport may use. */
const savedBy = (t: Trip, who: Address) => t.chain.readContract({ address: WAVAX, abi: erc20Abi, functionName: "balanceOf", args: [who] });
const allowedBy = (t: Trip, who: Address) => t.chain.readContract({ address: WAVAX, abi: erc20Abi, functionName: "allowance", args: [who, SEAPORT] });

/** What the puppets' own contract asks for every sale. */
async function royaltyOf(t: Trip): Promise<Royalty> {
  const [to, amount] = await t.chain.readContract({ address: PUPPETS, abi: royaltyAbi, functionName: "royaltyInfo", args: [ONE, BigInt(10_000)] });
  return { to, bps: Number(amount) };
}

/** Whether Seaport may already swap these, so that nobody is asked twice. */
async function maySwap(t: Trip, ids: number[]): Promise<boolean> {
  const [all, each] = await Promise.all([maySwapAll(t), Promise.all(ids.map((id) => t.chain.readContract({ address: PUPPETS, abi: erc721Abi, functionName: "getApproved", args: [BigInt(id)] })))]);
  return all || each.every((who) => isAddressEqual(who, SEAPORT));
}
const maySwapAll = (t: Trip) => t.chain.readContract({ address: PUPPETS, abi: erc721Abi, functionName: "isApprovedForAll", args: [t.me, SEAPORT] });

/** Stops before the first question when there is not enough for the money and the fees of all that follows. */
async function feesFor(t: Trip, payments: number, value = ZERO) {
  if (!payments) return;
  const [have, each] = await Promise.all([t.chain.getBalance({ address: t.me }), t.chain.getGasPrice()]);
  if (have < value + each * SMALL_PAYMENT * BigInt(payments)) throw tooDear(value, have, true);
}

/* ── The shop ── */

async function shop<T>(path: string, body?: unknown): Promise<T> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 20_000);
  try {
    const res = await fetch(`/api/market${path}`, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: stop.signal });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new ShopError(typeof data?.error === "string" ? data.error : "", res.status);
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

/** The shop as it is this moment. Nothing starts while trading is off, whatever a window thinks. */
async function openShop(): Promise<MarketView> {
  const view = await shop<MarketView>("");
  if (!view.open) throw new Stop("Trading opens soon.");
  return view;
}

/** Asks again when the shop was busy or did not answer. When it said no, it said no. */
async function insist<T>(ask: () => Promise<T>, waits: number[], evenAfterNo = false): Promise<T> {
  for (const wait of waits) {
    try {
      return await ask();
    } catch (error) {
      if (!evenAfterNo && error instanceof ShopError && error.status < 500 && error.status !== 429) throw error;
      await pause(wait);
    }
  }
  return ask();
}

/** Tells the shop that something changed. The trade is done whether it listens or not, so this goes on by itself. */
const tellShop = (tx: Hash) => insist(() => shop("/settled", { tx }), [1_000, 3_000, 10_000, 30_000, 90_000], true).catch(() => undefined);

/* ── Saying it plainly ── */

/** 0.2 for 0.29999: nobody is told that they have more than they do. */
const roughly = (wei: bigint) => avax((wei / STEP) * STEP).replace(" AVAX", "");

function tooDear(cost: bigint, have: bigint, fee = false) {
  if (!cost) return new Stop(`This needs a little AVAX for the network fee, and you have ${roughly(have)}.`);
  return new Stop(`This costs ${avax(cost)}${fee ? " and a small network fee," : ""} and you have ${roughly(have)}.`);
}

/** Whether an error, or anything wrapped in it, carries one of these names. */
function named(error: unknown, ...names: string[]): boolean {
  let e = error as { name?: unknown; cause?: unknown } | undefined;
  for (let depth = 0; e && typeof e === "object" && depth < 12; depth++, e = e.cause as typeof e) if (names.includes(String(e.name))) return true;
  return false;
}

/** Whether the person said no in their wallet. Wallets wrap that in all sorts of paper. */
export function saidNo(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== "object" || depth > 8) return false;
  const e = error as Record<string, unknown>;
  if ([4001, 5000, "4001", "ACTION_REJECTED"].includes(e.code as number) || e.name === "UserRejectedRequestError") return true;
  if (typeof e.message === "string" && /\buser (has )?(rejected|denied|declined|refused|cancell?ed|exited|closed)\b|\b(rejected|denied|declined|refused|cancell?ed) by (the )?user\b/i.test(e.message)) return true;
  return [e.cause, e.error, e.data, e.originalError, e.info].some((inside) => saidNo(inside, depth + 1));
}

const GONE = "It is not for sale for this price any more.";
const ELSEWHERE = "Your wallet is on another network.";
const REFUSED: Partial<Record<SeaportError["code"], string>> = {
  ORDER_FILLED: "It just went to somebody else.",
  OFFERER_INSUFFICIENT_BALANCE: "It just went to somebody else.",
  ORDER_CANCELLED: GONE,
  ORDER_EXPIRED: GONE,
  OFFERER_INSUFFICIENT_APPROVAL: GONE,
  CHAIN_MISMATCH: ELSEWHERE,
  INVALID_BULK_SIGNATURE: "Your wallet cannot set several prices at once. Sell them one at a time.",
};

/** Whatever went wrong, as something a person can use: what happened, how things stand, what to do. */
export function inWords(error: unknown, sofar: string): Stop {
  if (error instanceof Stop) return error;
  if (saidNo(error)) return quietly(sofar);
  const plain = (what: string, next = "") => new Stop([what, sofar, next].filter(Boolean).join(" "));
  const later = "Try again in a moment.";

  if (error instanceof ShopError) {
    if (error.status === 403) return new Stop("Trading opens soon.");
    return error.status < 500 && error.status !== 429 && error.message ? plain(error.message) : plain("The shop did not answer.", later);
  }
  if (error instanceof SeaportError && REFUSED[error.code]) return plain(REFUSED[error.code]!);
  if (named(error, "ChainMismatchError", "SwitchChainError")) return plain(ELSEWHERE, "Choose Avalanche in it, then try again.");
  if (named(error, "InsufficientFundsError")) return plain("Your wallet has too little AVAX for this and the network fee.");
  if (named(error, "ContractFunctionRevertedError", "ExecutionRevertedError")) return plain("This cannot be done any more.", "Reload the page and look again.");
  if (named(error, "HttpRequestError", "TimeoutError", "AbortError", "TypeError", "WebSocketRequestError", "LimitExceededRpcError")) return plain("The network did not answer.", later);
  // The wallet itself stumbled. It may or may not have sent something, so nothing is promised here.
  return new Stop("Something went wrong in your wallet. Look there first, then try again.");
}
