import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverFeatures } from "@/env";
import { getWorldSession } from "@/lib/world/session";
import { utcDay } from "@/lib/toolkit/core";
import { anonVisitor, isUniqueViolation } from "@/lib/toolkit/server";

export const dynamic = "force-dynamic";

/**
 * Someone opened the tool. Counted once per person per tool per day, signed
 * in or not; signed-out visitors are a salted daily hash, never an IP.
 * This is the number the home page ranks by most.
 */
export async function POST(request: NextRequest, { params }: { params: { slug: string } }) {
  if (!serverFeatures().database) return NextResponse.json({ counted: false });
  try {
    const tool = await prisma.tool.findUnique({ where: { slug: params.slug }, select: { id: true, hidden: true } });
    if (!tool || tool.hidden) return NextResponse.json({ error: "Tool not found" }, { status: 404 });
    const day = utcDay();
    const session = getWorldSession(request);
    const visitor = session
      ? session.address.toLowerCase()
      : anonVisitor(request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "", request.headers.get("user-agent") || "", day);
    try {
      await prisma.toolUse.create({ data: { toolId: tool.id, visitor, day } });
    } catch (e) {
      if (isUniqueViolation(e)) return NextResponse.json({ counted: false });
      throw e;
    }
    await prisma.tool.update({ where: { id: tool.id }, data: { lastUsedAt: new Date() } });
    return NextResponse.json({ counted: true });
  } catch (error) {
    console.error("Error counting tool use:", error);
    return NextResponse.json({ counted: false }, { status: 500 });
  }
}
