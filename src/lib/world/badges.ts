import { prisma } from "@/lib/prisma";

/** Badges people earn by themselves. Admins can give any other one from a profile. */
export const COMPETED = { name: "Competitor", description: "Entered a Telescope competition", icon: "🏁", rarity: "Common" };
export const STILL_BUILDING = { name: "Still building", description: "Shared progress three months after entering a competition", icon: "🌱", rarity: "Rare" };

const THREE_MONTHS = 90 * 86_400_000;

export async function awardBadge(userId: string, badge: typeof COMPETED, reason: string) {
  const { id: badgeId } = await prisma.badge.upsert({ where: { name: badge.name }, create: badge, update: {} });
  const once = { userId_badgeId: { userId, badgeId } };
  await prisma.userBadge.upsert({ where: once, create: { userId, badgeId, awardedBy: "telescope", reason }, update: {} });
}

/** Most competition projects stop within weeks. This is for the people who are still at it. */
export async function stillBuilding(address: string) {
  const user = await prisma.user.findUnique({ where: { address }, select: { id: true } });
  if (!user) return;
  const entry = await prisma.entry.findFirst({
    where: {
      status: { not: "DRAFT" },
      tournament: { not: "RESEARCH_PAPERS" },
      revealAuthorship: true,
      createdAt: { lt: new Date(Date.now() - THREE_MONTHS) },
      OR: [{ authorId: user.id }, { crew: { members: { some: { userId: user.id, leftAt: null } } } }],
    },
    select: { title: true },
  });
  if (entry) await awardBadge(user.id, STILL_BUILDING, entry.title);
}
