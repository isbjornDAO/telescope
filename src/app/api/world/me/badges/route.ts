import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { firstOnAvalanche } from "@/lib/avalanche-age";
import { avalancheBadge, CLAIMS, claimedOn, firstUsedOn, hereBadge, isAvalanche } from "@/lib/badge-claims";
import { handle, ok, noStore, parseBody } from "@/lib/world/api";
import { awardBadge } from "@/lib/world/badges";
import { WorldError } from "@/lib/world/errors";
import { requireWorldUser } from "@/lib/world/session";

export const dynamic = "force-dynamic";

const Body = z.object({ claim: z.enum(CLAIMS) });

// POST /api/world/me/badges - claim a badge for yourself. The server's clock and the chain decide, never the browser.
export const POST = handle(async (req) => {
  const user = await requireWorldUser(req);
  const { claim } = await parseBody(req, Body);

  if (claim === "here") {
    const badge = hereBadge();
    await awardBadge(user.id, badge, claimedOn());
    return ok({ badge: badge.name }, noStore);
  }

  const mine = await prisma.userBadge.findMany({ where: { userId: user.id }, include: { badge: true } });
  const had = mine.find((b) => isAvalanche(b.badge.name));
  if (had) return ok({ badge: had.badge.name }, noStore);
  const first = await firstOnAvalanche(user.address);
  if (!first) throw new WorldError("This wallet has not made a transaction on Avalanche yet.", 404);
  const badge = avalancheBadge(first);
  await awardBadge(user.id, badge, firstUsedOn(first));
  return ok({ badge: badge.name }, noStore);
});
