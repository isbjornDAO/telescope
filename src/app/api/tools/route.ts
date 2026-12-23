import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverFeatures } from "@/env";
import { viewerFromRequest } from "@/lib/world/viewer";
import { requireWorldUser, WorldError } from "@/lib/world/session";
import { slugify, validateDock } from "@/lib/toolkit/core";
import { ensureToolsBoard, isUniqueViolation, loadToolkit } from "@/lib/toolkit/server";
import { samplePayload } from "@/lib/toolkit/sample";
import { createHash } from "crypto";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** The whole toolkit: ranked tools, totals, and the latest conversation. */
export async function GET(request: NextRequest) {
  if (!serverFeatures().database) return NextResponse.json(samplePayload());
  try {
    const viewer = await viewerFromRequest(request);
    return NextResponse.json(await loadToolkit(viewer));
  } catch (error) {
    console.error("Error loading toolkit:", error);
    return NextResponse.json({ error: "Failed to load the toolkit" }, { status: 500 });
  }
}

/** Dock a tool. One signed-in tap; the conversation thread is created with it. */
export async function POST(request: NextRequest) {
  if (!serverFeatures().database) {
    return NextResponse.json({ error: "Docking is off on this preview: it has no database." }, { status: 503 });
  }
  try {
    const actor = await requireWorldUser(request);
    const me = actor.address.toLowerCase();
    const parsed = validateDock(await request.json().catch(() => ({})));
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { url, name, summary, shelf, tags, avalanche } = parsed.value;

    const existing = await prisma.tool.findUnique({ where: { urlKey: url.key }, select: { slug: true, name: true } });
    if (existing) {
      return NextResponse.json({ error: `${existing.name} is already in the toolkit. Upvote it instead.`, slug: existing.slug }, { status: 409 });
    }

    let slug = slugify(name);
    if (await prisma.tool.findUnique({ where: { slug }, select: { id: true } })) {
      slug = `${slug}-${url.key.length.toString(36)}${Date.now().toString(36).slice(-3)}`;
    }

    const board = await ensureToolsBoard();
    const posterId = createHash("md5")
      .update(me + board.name + (process.env.POSTER_SALT || "telescope-salt"))
      .digest("hex")
      .substring(0, 8);

    const tool = await prisma.$transaction(async (tx) => {
      const thread = await tx.thread.create({
        data: { boardId: board.id, subject: name, ownerAddress: me },
      });
      await tx.post.create({
        data: {
          threadId: thread.id,
          comment: `${summary}\n${url.href}`,
          walletAddress: me,
          posterId,
          isOp: false,
          anonymous: true,
        },
      });
      await tx.board.update({ where: { id: board.id }, data: { totalThreadsCreated: { increment: 1 } } });
      return tx.tool.create({
        data: {
          slug,
          name,
          url: url.href,
          urlKey: url.key,
          kind: url.kind,
          shelf,
          tags,
          summary,
          avalanche,
          dockedBy: me,
          threadId: thread.id,
        },
      });
    });

    return NextResponse.json({ success: true, slug: tool.slug });
  } catch (error) {
    if (error instanceof WorldError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (isUniqueViolation(error)) return NextResponse.json({ error: "That tool was just docked by someone else." }, { status: 409 });
    console.error("Error docking tool:", error);
    return NextResponse.json({ error: "Failed to dock the tool" }, { status: 500 });
  }
}
