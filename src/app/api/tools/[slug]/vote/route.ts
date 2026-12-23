import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverFeatures } from "@/env";
import { requireWorldUser, WorldError } from "@/lib/world/session";
import { isUniqueViolation } from "@/lib/toolkit/server";

export const dynamic = "force-dynamic";

/** Toggle your upvote. Upvotes earn no points, so there is nothing to farm. */
export async function POST(request: NextRequest, { params }: { params: { slug: string } }) {
  if (!serverFeatures().database) return NextResponse.json({ error: "Voting is off on this preview." }, { status: 503 });
  try {
    const me = (await requireWorldUser(request)).address.toLowerCase();
    const tool = await prisma.tool.findUnique({ where: { slug: params.slug } });
    if (!tool || tool.hidden) return NextResponse.json({ error: "Tool not found" }, { status: 404 });
    if (tool.dockedBy === me) return NextResponse.json({ error: "You can't upvote your own find." }, { status: 403 });

    const existing = await prisma.toolVote.findUnique({ where: { toolId_address: { toolId: tool.id, address: me } } });
    if (existing) {
      await prisma.toolVote.delete({ where: { id: existing.id } });
      const t = await prisma.tool.update({ where: { id: tool.id }, data: { upvotes: { decrement: 1 } } });
      return NextResponse.json({ voted: false, upvotes: t.upvotes });
    }
    try {
      await prisma.toolVote.create({ data: { toolId: tool.id, address: me } });
    } catch (e) {
      if (isUniqueViolation(e)) return NextResponse.json({ voted: true, upvotes: tool.upvotes });
      throw e;
    }
    const t = await prisma.tool.update({ where: { id: tool.id }, data: { upvotes: { increment: 1 } } });
    return NextResponse.json({ voted: true, upvotes: t.upvotes });
  } catch (error) {
    if (error instanceof WorldError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error voting on tool:", error);
    return NextResponse.json({ error: "Failed to vote" }, { status: 500 });
  }
}
