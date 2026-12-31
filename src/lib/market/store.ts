import { orderToJson, type OrderWithCounterJson } from "@opensea/seaport-js";
import type { Prisma } from "@prisma/client";
import { getAddress, type Address, type Hash } from "viem";
import { prisma } from "@/lib/prisma";
import type { ReadOrder } from "./orders";
import type { Kind } from "./types";

/** The only file that keeps prices. A row is an order somebody signed. Whether it still stands is for the chain to say. */

/** On the shelf: nobody has paid it or taken it down, and it has not ended. */
const open = () => ({ status: "open", endsAt: { gt: new Date() } });
/**
 * Still signed: what is on the shelf, and what the shop took off it to make
 * room ("dropped"). The chain would honour both, so their maker has to see both.
 */
const signed = () => ({ status: { in: ["open", "dropped"] }, endsAt: { gt: new Date() } });
const PARTS = { hash: true, kind: true, tokenId: true, maker: true, order: true, status: true } as const;

/** The names of all open orders, oldest first. Only the names, because this is asked every second somebody looks. */
export const openNames = async () => (await prisma.marketOrder.findMany({ where: open(), orderBy: { createdAt: "asc" }, select: { hash: true } })).map((row) => row.hash as Hash);

export const ordersNamed = async (names: Hash[]) => prisma.marketOrder.findMany({ where: { hash: { in: names } }, select: { hash: true, order: true } });

export const openOrder = async (hash: Hash) => prisma.marketOrder.findFirst({ where: { hash, ...open() }, select: PARTS });

export const signedBy = async (makers: Address[]) => prisma.marketOrder.findMany({ where: { maker: { in: makers.map((m) => getAddress(m)) }, ...signed() }, select: PARTS });

export const countOpen = async (kind: Kind) => prisma.marketOrder.count({ where: { kind, ...open() } });

/** The newest sales. One without a puppet is left out: an offer for any puppet, paid without telling us, does not say which it was. */
export const sales = async (most: number) => prisma.marketOrder.findMany({ where: { status: "sold", tokenId: { not: null } }, orderBy: { closedAt: "desc" }, take: most, select: { tokenId: true, price: true, closedAt: true, txHash: true } });

/** Keeps all of them or none. One that was closed opens again, because the chain has just said that it stands. */
export async function keep(orders: ReadOrder[]) {
  const names = orders.map((o) => o.hash);
  const save = async () => {
    const here = await ordersNamed(names);
    const data = orders
      .filter((o) => !here.some((row) => row.hash === o.hash))
      .map((o) => ({
        hash: o.hash,
        kind: o.kind,
        tokenId: o.id,
        maker: getAddress(o.maker),
        price: o.price,
        order: orderToJson(o.order) as unknown as Prisma.InputJsonValue,
        signature: o.order.signature,
        startsAt: new Date(o.startsAt * 1000),
        endsAt: new Date(o.endsAt * 1000),
      }));
    const again = prisma.marketOrder.updateMany({ where: { hash: { in: names }, status: { not: "open" } }, data: { status: "open", closedAt: null } });
    // In one go, or a batch that fails half way would leave its first half behind.
    await prisma.$transaction([again, ...(data.length ? [prisma.marketOrder.createMany({ data })] : [])]);
  };
  // The same order sent twice at the same moment: the second time round it is simply here.
  await save().catch(save);
}

/** Closes what is over, or takes off the shelf what has to make room. */
export const close = async (names: Hash[], status: "sold" | "cancelled" | "dropped", at = new Date()) =>
  prisma.marketOrder.updateMany({ where: { hash: { in: names }, status: status === "dropped" ? "open" : { in: ["open", "dropped"] } }, data: { status, closedAt: at } });

/** Takes back what was only just kept. */
export const drop = async (names: Hash[]) => prisma.marketOrder.deleteMany({ where: { hash: { in: names } } });

/** Rows that ended more than a day ago and were never paid. Nothing can bring them back, and nothing reads them. */
export const sweep = async () => prisma.marketOrder.deleteMany({ where: { status: { not: "sold" }, endsAt: { lt: new Date(Date.now() - 86_400_000) } } });

/** Writes a sale down with its receipt, whatever the row said before: an order is paid once, and this is when. */
export const sell = async (hash: Hash, { taker, id, tx, at }: { taker: Address; id: number | null; tx: Hash; at: Date }) =>
  prisma.marketOrder.updateMany({ where: { hash }, data: { status: "sold", taker, txHash: tx, closedAt: at, ...(id === null ? {} : { tokenId: id }) } });

/** Closes what somebody signed before they took everything down. */
export async function clear(maker: Address, counter: bigint, at: Date) {
  const old = (await signedBy([maker])).filter((row) => BigInt((row.order as unknown as OrderWithCounterJson).parameters.counter) < counter);
  if (old.length) await close(old.map((row) => row.hash as Hash), "cancelled", at);
}
