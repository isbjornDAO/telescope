import { getOrderHash, ItemType, orderFromJson, OrderType, type CreateOrderInput, type OrderWithCounter } from "@opensea/seaport-js";
import { isAddressEqual, zeroAddress, zeroHash, type Address, type Hash } from "viem";
import { WorldError } from "@/lib/world/errors";
import { HIGHEST, LONGEST_DAYS, LOWEST, PUPPETS, STEP, WAVAX } from "./config";
import { isPuppet } from "./puppets";
import type { Kind, Price, Royalty } from "./types";

/**
 * The only two shapes of order Telescope writes, accepts or pays.
 *
 * What a wallet signs here can move real money and real puppets, so an order
 * is read strictly, by the server before it is kept and by the browser before
 * it is paid. Anything unusual is refused, even where Seaport would allow it:
 * a price that moves, a part of an order, a second item, somebody else who
 * gets paid, a hook that runs on the way.
 */

const DAY = 86_400;
/** A clock can be a little off, and an order that starts "now" would not be valid yet on the chain. */
const EARLY = 60;

export const shareOf = (price: bigint, { bps }: Royalty) => (price * BigInt(bps)) / BigInt(10_000);

interface Terms { maker: Address; price: bigint; royalty: Royalty; days: number; now?: number }

const when = (days: number, now = Date.now()) => {
  const start = Math.floor(now / 1000) - EARLY;
  return { startTime: BigInt(start), endTime: BigInt(start + days * DAY) };
};

/** "I will sell this puppet for that much." Paid in AVAX, straight to the seller, with the royalty split off. */
export function listingOrder(id: number, { maker, price, royalty, days, now }: Terms): CreateOrderInput {
  const share = shareOf(price, royalty);
  return {
    ...when(days, now),
    offer: [{ itemType: ItemType.ERC721, token: PUPPETS, identifier: BigInt(id) }],
    consideration: [{ amount: price - share, recipient: maker }, ...(share ? [{ amount: share, recipient: royalty.to }] : [])],
  };
}

/** "I will pay that much for this puppet", or for any puppet when `id` is null. Paid in WAVAX, because plain AVAX cannot wait in a wallet for a yes. */
export function offerOrder(id: number | null, { maker, price, royalty, days, now }: Terms): CreateOrderInput {
  const share = shareOf(price, royalty);
  const puppet = { itemType: ItemType.ERC721, token: PUPPETS, recipient: maker } as const;
  return {
    ...when(days, now),
    offer: [{ token: WAVAX, amount: price }],
    consideration: [id === null ? { ...puppet, identifiers: [] } : { ...puppet, identifier: BigInt(id) }, ...(share ? [{ token: WAVAX, amount: share, recipient: royalty.to }] : [])],
  };
}

export interface ReadOrder extends Price {
  startsAt: number;
  counter: bigint;
  order: OrderWithCounter;
}

const no = (why: string): never => {
  throw new WorldError(why);
};

/** Reads somebody's order, or refuses it. It says nothing about whether the signature is real or the money is there: that takes the chain. */
export function readOrder(raw: unknown, royalty: Royalty, now = Date.now()): ReadOrder {
  let order: OrderWithCounter;
  try {
    order = orderFromJson(raw as Parameters<typeof orderFromJson>[0]);
  } catch {
    return no("That is not an order.");
  }
  const p = order.parameters;
  if (order.signature.length > 4_000) no("That is not an order.");
  if (p.orderType !== OrderType.FULL_OPEN || !isAddressEqual(p.zone, zeroAddress) || p.zoneHash !== zeroHash || p.conduitKey !== zeroHash) no("That order has rules Telescope does not use.");
  if (p.offer.length !== 1 || p.totalOriginalConsiderationItems !== BigInt(p.consideration.length)) no("That order has something extra in it.");
  if ([...p.offer, ...p.consideration].some((i) => i.startAmount !== i.endAmount || i.startAmount <= BigInt(0))) no("The price has to stay the same.");

  const seconds = Math.floor(now / 1000);
  const [startsAt, endsAt] = [Number(p.startTime), Number(p.endTime)];
  if (startsAt > seconds + EARLY || endsAt <= seconds) no("That price is not open now.");
  if (endsAt - seconds > LONGEST_DAYS * DAY) no(`A price can stand for ${LONGEST_DAYS} days at most.`);

  const [given] = p.offer;
  const [first, ...rest] = p.consideration;
  if (!first) no("That order asks for nothing.");
  const kind: Kind = given.itemType === ItemType.ERC721 ? "listing" : "offer";
  const puppet = kind === "listing" ? given : first;
  const money = kind === "listing" ? p.consideration : [given, ...rest];
  const [coin, token] = kind === "listing" ? [ItemType.NATIVE, zeroAddress] : [ItemType.ERC20, WAVAX];

  // The puppet: one, from this collection. Only an offer may leave open which.
  const any = kind === "offer" && puppet.itemType === ItemType.ERC721_WITH_CRITERIA && puppet.identifierOrCriteria === BigInt(0);
  const id = any ? null : Number(puppet.identifierOrCriteria);
  if (!isAddressEqual(puppet.token, PUPPETS) || puppet.startAmount !== BigInt(1)) no("Only puppets are traded here.");
  if (id !== null && (puppet.itemType !== ItemType.ERC721 || !isPuppet(id))) no("There is no such puppet.");

  // The money: one kind, to the person whose order it is, and the royalty. Nobody else.
  if (money.some((i) => i.itemType !== coin || !isAddressEqual(i.token, token) || i.identifierOrCriteria !== BigInt(0))) no(`A ${kind} is paid in ${kind === "listing" ? "AVAX" : "WAVAX"}.`);
  if (!isAddressEqual(first.recipient, p.offerer)) no("What the order asks for has to go to the person who signed it.");
  const price = kind === "listing" ? p.consideration.reduce((n, i) => n + i.startAmount, BigInt(0)) : given.startAmount;
  const share = shareOf(price, royalty);
  if (rest.length !== (share ? 1 : 0) || rest.some((i) => i.startAmount !== share || !isAddressEqual(i.recipient, royalty.to))) no("The royalty is not the one the puppets ask for.");
  if (price < LOWEST || price > HIGHEST || price % STEP) no("That price does not look right.");

  return { hash: getOrderHash(p) as Hash, kind, id, maker: p.offerer, price: price.toString(), startsAt, endsAt, counter: p.counter, order };
}
