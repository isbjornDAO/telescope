import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { WorldError } from "@/lib/world/errors";
import { requirePlatformAdmin } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

async function seedBoards() {
  try {
    // Check if boards already exist
    const existingBoards = await prisma.board.count();

    if (existingBoards > 0) {
      return NextResponse.json({
        message: "Boards already exist",
        count: existingBoards
      });
    }

    // Create all boards
    const boards = await prisma.board.createMany({
      data: FORUM_BOARDS
    });

    return NextResponse.json({
      success: true,
      message: "Boards created successfully",
      count: boards.count
    });
  } catch (error) {
    console.error("Error seeding boards:", error);
    return NextResponse.json({ error: "Failed to seed boards" }, { status: 500 });
  }
}

async function authorizedSeed(request: NextRequest) {
  try {
    await requirePlatformAdmin(request);
  } catch (error) {
    if (error instanceof WorldError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
  return seedBoards();
}

export async function GET(request: NextRequest) {
  return authorizedSeed(request);
}

export async function POST(request: NextRequest) {
  return authorizedSeed(request);
}
