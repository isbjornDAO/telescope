import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { missingGoods } from "@/lib/shop";
import { WorldError } from "@/lib/world/errors";
import { requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** One of the shop's own goods goes into the database with its first sale. */
async function rewardFor(id: string) {
  const found = await prisma.reward.findUnique({ where: { id } });
  if (found) return found;
  const known = await prisma.reward.findMany({ select: { name: true } });
  const good = missingGoods(known.map((r) => r.name)).find((g) => g.id === id);
  return good ? prisma.reward.upsert({ where: { id }, create: good, update: {} }) : null;
}

// POST /api/rewards/claim - Claim a reward
export async function POST(request: NextRequest) {
  try {
    const user = await requireWorldUser(request);
    const body = await request.json();
    const { rewardId } = body;

    if (typeof rewardId !== "string" || !/^[0-9a-f]{24}$/i.test(rewardId)) throw new WorldError("That is not in the shop.", 404);

    const reward = await rewardFor(rewardId);
    if (!reward || !reward.active) throw new WorldError("That is not in the shop.", 404);
    if (await prisma.claim.findFirst({ where: { userId: user.id, rewardId: reward.id } })) throw new WorldError("You already have this one.", 400);

    // Stock and coins are checked by the same write that takes them, so two taps at once cannot spend the same coins or sell the last one twice.
    const { claim, coins } = await prisma.$transaction(async (tx) => {
      const taken = await tx.reward.updateMany({ where: { id: reward.id, claimed: { lt: reward.totalAvailable } }, data: { claimed: { increment: 1 } } });
      if (!taken.count) throw new WorldError("It is sold out.", 400);
      const paid = await tx.user.updateMany({ where: { id: user.id, coins: { gte: reward.xpRequired } }, data: { coins: { decrement: reward.xpRequired } } });
      if (!paid.count) throw new WorldError("You need more coins for that.", 400);
      const claim = await tx.claim.create({ data: { userId: user.id, rewardId: reward.id, coinsSpent: reward.xpRequired } });
      const { coins } = await tx.user.findUniqueOrThrow({ where: { id: user.id }, select: { coins: true } });
      return { claim, coins };
    });
    return NextResponse.json({ success: true, claim, newCoins: coins });
  } catch (error) {
    if (error instanceof WorldError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Error claiming reward:", error);
    return NextResponse.json(
      { error: "Failed to claim reward" },
      { status: 500 }
    );
  }
}
