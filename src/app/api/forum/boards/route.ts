import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { missingBoards, presentBoards } from "@/lib/forum-boards";
import { handle } from "@/lib/world/api";
import { requirePlatformAdmin } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const existing = await prisma.board.findMany({ select: { name: true } });
    for (const board of missingBoards(existing.map((b) => b.name))) {
      // Upsert, so two first readers at once cannot collide.
      await prisma.board.upsert({ where: { name: board.name }, create: board, update: {} });
    }

    const boards = await prisma.board.findMany({
      include: {
        _count: {
          select: { threads: true }
        }
      },
      orderBy: { createdAt: 'asc' }
    });

    return NextResponse.json(presentBoards(boards), {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("Error fetching boards:", error);
    return NextResponse.json(
      { error: "Failed to fetch boards", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export const POST = handle(async (request) => {
  await requirePlatformAdmin(request);

  try {
    const { name, title, description } = await request.json();

    if (!name || !title || !description) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const board = await prisma.board.create({
      data: {
        name,
        title,
        description
      }
    });

    return NextResponse.json(board);
  } catch (error) {
    console.error("Error creating board:", error);
    return NextResponse.json(
      { error: "Failed to create board", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
});
