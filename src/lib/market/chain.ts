import { randomBytes } from "node:crypto";
import { seaportAbi } from "@opensea/seaport-js/abi";
import { BaseError, ContractFunctionRevertedError, createPublicClient, erc20Abi, erc721Abi, fallback, http, isAddressEqual, parseAbi, parseEventLogs, TransactionReceiptNotFoundError, zeroAddress, type Address, type Hash } from "viem";
import { avalanche } from "viem/chains";
import { env } from "@/env";
import { AVAX_USD, PUPPETS, SEAPORT, WAVAX } from "./config";
import type { ReadOrder } from "./orders";
import { IDS } from "./puppets";
import type { Royalty } from "./types";

/**
 * The only file that talks to Avalanche. It reads, and never sends anything.
 *
 * What comes from here decides what somebody pays, so a question the chain did
 * not answer is "not known" (null), never a guess.
 */

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const ZERO = BigInt(0);

const nodes = [env.AVALANCHE_RPC_URL, "https://api.avax.network/ext/bc/C/rpc", "https://avalanche-c-chain-rpc.publicnode.com"];
const client = createPublicClient({
  chain: avalanche,
  // One node after the other, each once: a question that all of them failed is asked again with the next visitor.
  // "no-store", because Next would otherwise keep what they said for a year, and give it to the next server that starts.
  transport: fallback(nodes.flatMap((url) => (url ? http(url, { timeout: 4 * SECOND, fetchOptions: { cache: "no-store" } }) : [])), { retryCount: 0 }),
  // Questions asked together travel together, about a hundred to a call: finding who has a puppet takes the contract many steps.
  batch: { multicall: { batchSize: 4_000 } },
  // A contract may answer "fetch this address for me". The makers of orders can be contracts, and this server runs no errands for them.
  ccipRead: false,
});
const seaport = { address: SEAPORT, abi: seaportAbi } as const;
const puppets = { address: PUPPETS, abi: erc721Abi } as const;
const wavax = { address: WAVAX, abi: erc20Abi } as const;
const contract = { address: PUPPETS, abi: parseAbi(["function royaltyInfo(uint256 id, uint256 price) view returns (address to, uint256 share)"]) } as const;
const feed = { address: AVAX_USD, abi: parseAbi(["function latestRoundData() view returns (uint80, int256 answer, uint256, uint256 updatedAt, uint80)", "function decimals() view returns (uint8)"]) } as const;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

let complained = 0;
/** At most once a minute, and only the short version: the long one has the address of our own node in it. */
function complain(error: unknown) {
  if (Date.now() - complained < MINUTE) return;
  complained = Date.now();
  console.error("Avalanche did not answer:", error instanceof BaseError ? error.shortMessage : error);
}

/** An answer, and when it was asked for. */
export interface Answer<T> { at: number; value: T }

/**
 * A question that many visitors ask. It goes out once for all of them, and the answer is good for `life`.
 * When the chain fails or is slow the last good answer serves for up to `most`. After that it is null.
 * `since` asks for an answer no older than that moment.
 */
function remembered<T>(life: number, most: number, read: () => Promise<T>) {
  let last: Answer<T> | null = null;
  let asking: Promise<void> | null = null;
  let failed = 0;
  const good = () => (last && Date.now() - last.at < most ? last : null);
  return async (since = 0): Promise<Answer<T> | null> => {
    const at = Date.now();
    if (last && at - last.at < life && last.at >= since) return last;
    // A silent chain is left alone for a few seconds, and nobody waits for it meanwhile.
    if (!asking && at - failed > 5 * SECOND)
      asking = read()
        .then((value) => void (last = { at, value }))
        .catch((error) => (complain(error), void (failed = Date.now())))
        .finally(() => (asking = null));
    if (asking) await (good() ? Promise.race([asking, wait(2 * SECOND)]) : asking);
    return good();
  };
}

/** Who has each puppet. The first is puppet 1. Null for one the chain did not tell. */
export const owners = remembered<(Address | null)[]>(MINUTE, 60 * MINUTE, async () => {
  let error: unknown;
  const all = await Promise.all(IDS.map((id) => client.readContract({ ...puppets, functionName: "ownerOf", args: [BigInt(id)] }).catch((e) => ((error = e), null))));
  if (all.every((who) => !who)) throw error;
  return all;
});

/** US dollars for one AVAX. Null when the feed makes no sense or has said nothing for longer than the day it promises. */
export const dollars = remembered<number | null>(3 * MINUTE, 30 * MINUTE, async () => {
  const [[, answer, , updatedAt], decimals] = await Promise.all([client.readContract({ ...feed, functionName: "latestRoundData" }), client.readContract({ ...feed, functionName: "decimals" })]);
  return answer > ZERO && Date.now() / 1000 - Number(updatedAt) < 25 * 3600 ? Number(answer) / 10 ** decimals : null;
});

/** What the puppets' own contract asks for on every sale. Null when it makes no sense, and then nothing can be traded. */
export const royalty = remembered<Royalty | null>(5 * MINUTE, 60 * MINUTE, async () => {
  const [to, bps] = await client.readContract({ ...contract, functionName: "royaltyInfo", args: [BigInt(1), BigInt(10_000)] });
  return isAddressEqual(to, zeroAddress) || bps >= BigInt(10_000) ? null : { to, bps: Number(bps) };
});

const lastBlock = remembered(5 * SECOND, MINUTE, async () => Number((await client.getBlock()).timestamp) * 1000);

/** The time Seaport would go by if somebody paid now: ours, unless the chain is ahead of us. */
export const now = async () => Math.max(Date.now(), (await lastBlock())?.value ?? 0);

/** One seller can have hundreds of puppets on the shelf. What their orders all ask about the same wallet goes out once. */
const asking = new Map<string, Promise<unknown>>();
function once<T>(question: string, read: () => Promise<T>): Promise<T> {
  // Only for this moment. Remembering is up to `standing`.
  if (!asking.size) setTimeout(() => asking.clear());
  if (!asking.has(question)) asking.set(question, read());
  return asking.get(question) as Promise<T>;
}

export interface Standing {
  /** Why it cannot be paid right now, in words for people. Null when it can. */
  why: string | null;
  /** Set when it can never be paid again. */
  over: "sold" | "cancelled" | null;
}

async function puppetMissing({ id, maker }: ReadOrder) {
  const args = [BigInt(id!)] as const;
  const [owner, all] = await Promise.all([
    once(`owner ${id}`, () => client.readContract({ ...puppets, functionName: "ownerOf", args })),
    once(`all ${maker}`, () => client.readContract({ ...puppets, functionName: "isApprovedForAll", args: [maker, SEAPORT] })),
  ]);
  if (!isAddressEqual(owner, maker)) return `Puppet #${id} is not in that wallet.`;
  if (all || isAddressEqual(await client.readContract({ ...puppets, functionName: "getApproved", args }), SEAPORT)) return null;
  return `That wallet has not allowed the sale of Puppet #${id} yet.`;
}

async function moneyMissing({ maker, price }: ReadOrder) {
  const [has, may] = await Promise.all([
    once(`has ${maker}`, () => client.readContract({ ...wavax, functionName: "balanceOf", args: [maker] })),
    once(`may ${maker}`, () => client.readContract({ ...wavax, functionName: "allowance", args: [maker, SEAPORT] })),
  ]);
  if (has < BigInt(price)) return "There is not enough AVAX set aside for that offer.";
  return may < BigInt(price) ? "That wallet has not allowed the offer yet." : null;
}

async function look(o: ReadOrder): Promise<Standing> {
  const [[, cancelled, filled], counter, missing, time] = await Promise.all([
    client.readContract({ ...seaport, functionName: "getOrderStatus", args: [o.hash] }),
    once(`counter ${o.maker}`, () => client.readContract({ ...seaport, functionName: "getCounter", args: [o.maker] })),
    o.kind === "listing" ? puppetMissing(o) : moneyMissing(o),
    now(),
  ]);
  // Sold comes first, because Seaport lets people cancel what has already been paid.
  if (filled > ZERO) return { why: "That has already been sold.", over: "sold" };
  // Counters only go up: an older one is over for good, a newer one only means that this node is behind.
  if (cancelled || counter > o.counter) return { why: "That price has been taken down.", over: "cancelled" };
  if (counter !== o.counter || o.startsAt * 1000 > time || o.endsAt * 1000 <= time) return { why: "That price is not open now.", over: null };
  return { why: missing, over: null };
}

const looked = new Map<Hash, (since?: number) => Promise<Answer<Standing> | null>>();

/** Whether an order can be paid. Null when nobody could find out for a minute. */
export async function standing(order: ReadOrder, since?: number): Promise<Answer<Standing> | null> {
  if (looked.size > 5_000) looked.clear();
  if (!looked.has(order.hash)) looked.set(order.hash, remembered(15 * SECOND, MINUTE, () => look(order)));
  return looked.get(order.hash)!(since);
}

/** The first order that its maker did not sign, or null. Seaport is the judge, so every kind of wallet and signature counts. */
export async function unsigned(orders: ReadOrder[]): Promise<ReadOrder | null> {
  try {
    // From an address nobody has: Seaport asks for no signature when the maker is the one calling.
    await client.simulateContract({ ...seaport, functionName: "validate", args: [orders.map((o) => o.order)], account: `0x${randomBytes(20).toString("hex")}` });
    return null;
  } catch (error) {
    if (!(error instanceof BaseError) || !error.walk((e) => e instanceof ContractFunctionRevertedError)) throw error;
    // It refuses them together. Asked about each, it says which one it is, and nobody is blamed when it cannot.
    const each = await client.multicall({ contracts: orders.map((o) => ({ ...seaport, functionName: "validate", args: [[o.order]] }) as const), batchSize: 200_000 });
    const bad = orders.find((_, i) => each[i].status === "failure");
    if (!bad) throw error;
    return bad;
  }
}

export interface Payment {
  at: Date;
  sold: { hash: Hash; taker: Address; id: number | null }[];
  cancelled: Hash[];
  /** Wallets that took everything down at once: what they signed under an older counter is over. */
  cleared: { maker: Address; counter: bigint }[];
}

/** What a payment did, in Seaport's own words. Null when it is not there after 15 seconds, "failed" when it did not go through. */
export async function payment(tx: Hash): Promise<Payment | "failed" | null> {
  const find = () =>
    client.getTransactionReceipt({ hash: tx }).catch((error) => {
      if (error instanceof TransactionReceiptNotFoundError) return null;
      throw error;
    });
  let receipt = await find();
  for (let waited = 0; !receipt && waited < 15; waited++) receipt = (await wait(SECOND), await find());
  if (!receipt) return null;
  if (receipt.status !== "success") return "failed";
  const { timestamp } = await client.getBlock({ blockNumber: receipt.blockNumber });
  const done: Payment = { at: new Date(Number(timestamp) * 1000), sold: [], cancelled: [], cleared: [] };
  // Any contract can write a line that looks like a sale. Only Seaport's own count.
  for (const log of parseEventLogs({ abi: seaportAbi, logs: receipt.logs.filter((l) => isAddressEqual(l.address, SEAPORT)) })) {
    if (log.eventName === "OrderFulfilled") {
      const puppet = [...log.args.offer, ...log.args.consideration].find((i) => isAddressEqual(i.token, PUPPETS));
      done.sold.push({ hash: log.args.orderHash, taker: log.args.recipient, id: puppet ? Number(puppet.identifier) : null });
    }
    if (log.eventName === "OrderCancelled") done.cancelled.push(log.args.orderHash);
    if (log.eventName === "CounterIncremented") done.cleared.push({ maker: log.args.offerer, counter: log.args.newCounter });
  }
  return done;
}
