import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverFeatures } from "@/env";
import { requireWorldUser, WorldError } from "@/lib/world/session";
import { TOOLKIT, pointsForCheck } from "@/lib/toolkit/core";
import { addPoints, isUniqueViolation } from "@/lib/toolkit/server";

export const dynamic = "force-dynamic";

/**
 * "It works for me." One per person per tool, never on your own find.
 * The checker earns a little; the person who docked it earns once the
 * tool reaches the threshold.
 */
export async function POST(request: NextRequest, { params }: { params: { slug: string } }) {
  if (!serverFeatures().database) return NextResponse.json({ error: "Checking is off on this preview." }, { status: 503 });
  try {
    const me = (await requireWorldUser(request)).address.toLowerCase();
    const tool = await prisma.tool.findUnique({ where: { slug: params.slug } });
    if (!tool || tool.hidden) return NextResponse.json({ error: "Tool not found" }, { status: 404 });
    if (tool.dockedBy === me) return NextResponse.json({ error: "Other people check your find, not you." }, { status: 403 });

    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    const checksToday = await prisma.toolCheck.count({ where: { address: me, createdAt: { gte: since } } });

    try {
      await prisma.toolCheck.create({ data: { toolId: tool.id, address: me } });
    } catch (e) {
      if (isUniqueViolation(e)) return NextResponse.json({ error: "You already checked this one." }, { status: 409 });
      throw e;
    }
    const updated = await prisma.tool.update({ where: { id: tool.id }, data: { checks: { increment: 1 } } });

    const earned = pointsForCheck(checksToday);
    await addPoints(me, earned);

    // Pay the docker exactly once: the conditional update only matches while unpaid.
    if (updated.checks >= TOOLKIT.checksToCount) {
      const paid = await prisma.tool.updateMany({
        where: { id: tool.id, checkedRewardAt: null },
        data: { checkedRewardAt: new Date() },
      });
      if (paid.count === 1) await addPoints(tool.dockedBy, TOOLKIT.pointsDockChecked);
    }

    return NextResponse.json({ checks: updated.checks, earned });
  } catch (error) {
    if (error instanceof WorldError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error checking tool:", error);
    return NextResponse.json({ error: "Failed to check" }, { status: 500 });
  }
}
