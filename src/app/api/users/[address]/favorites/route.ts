import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, fail } from "@/lib/world/api";
import { requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

// GET user's favorite games and movies
export async function GET(
  request: NextRequest,
  { params }: { params: { address: string } }
) {
  const { address } = params;

  try {
    const user = await prisma.user.findUnique({
      where: { address },
      select: {
        favoriteGames: true,
        favoriteMovies: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      favoriteGames: user.favoriteGames || [],
      favoriteMovies: user.favoriteMovies || [],
    });
  } catch (error) {
    console.error("Error fetching favorites:", error);
    return NextResponse.json(
      { error: "Failed to fetch favorites" },
      { status: 500 }
    );
  }
}

// POST updates the signed-in user's favorite games and movies
export const POST = handle(async (
  request,
  { params }: { params: { address: string } }
) => {
  const owner = await requireWorldUser(request);
  if (owner.address.toLowerCase() !== params.address.toLowerCase()) {
    return fail("You can only edit your own favorites.", 403);
  }

  try {
    const body = await request.json();
    const { favoriteGames, favoriteMovies } = body;

    const user = await prisma.user.update({
      where: { id: owner.id },
      data: {
        ...(favoriteGames !== undefined && { favoriteGames }),
        ...(favoriteMovies !== undefined && { favoriteMovies }),
      },
    });

    return NextResponse.json({
      success: true,
      favoriteGames: user.favoriteGames,
      favoriteMovies: user.favoriteMovies,
    });
  } catch (error) {
    console.error("Error updating favorites:", error);
    return NextResponse.json(
      { error: "Failed to update favorites" },
      { status: 500 }
    );
  }
});
