import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { missingGoods } from "@/lib/shop";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

// GET /api/rewards - Fetch all active rewards
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const walletAddress = searchParams.get('address');

    const rewards = await prisma.reward.findMany({
      where: {
        active: true,
      },
      orderBy: {
        xpRequired: 'asc',
      },
      include: {
        claims: {
          select: {
            id: true,
            userId: true,
          },
        },
      },
    });

    // Whose it is, if they said. Accounts are kept in lower case, and older ones as the wallet spelled them.
    const user = walletAddress && /^0x[0-9a-f]{40}$/i.test(walletAddress)
      ? (await prisma.user.findUnique({ where: { address: walletAddress.toLowerCase() }, select: { id: true } })) ??
        (await prisma.user.findFirst({ where: { address: { equals: walletAddress, mode: "insensitive" } }, select: { id: true } }))
      : null;

    // Transform to include available count and claimed status
    // Who claimed what stays here; only the count leaves.
    const rewardsWithAvailability = rewards.map(({ claims, ...reward }) => {
      const hasClaimed = user
        ? claims.some(claim => claim.userId === user.id)
        : false;

      return {
        ...reward,
        available: reward.totalAvailable - reward.claimed,
        claimCount: claims.length,
        hasClaimed,
      };
    });

    // An item an admin switched off stays off: it is still in the database, only not listed.
    const known = await prisma.reward.findMany({ select: { name: true } });
    const unsold = missingGoods(known.map((r) => r.name)).map((g) => ({ ...g, claimed: 0, active: true, available: g.totalAvailable, claimCount: 0, hasClaimed: false }));
    return NextResponse.json([...rewardsWithAvailability, ...unsold].sort((a, b) => a.xpRequired - b.xpRequired));
  } catch (error) {
    console.error("Error fetching rewards:", error);
    return NextResponse.json(
      { error: "Failed to fetch rewards" },
      { status: 500 }
    );
  }
}
