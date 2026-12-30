import { NextResponse } from "next/server";
import { handle, fail } from "@/lib/world/api";
import { requireWorldUser } from "@/lib/world/session";
import { z } from "zod";
import { getXpForNextLevel } from "@/lib/xp";

// Schema to validate the query parameters
const userQuerySchema = z.object({
  walletAddress: z
    .string()
    .regex(/^0x[a-fA-F0-9]{40}$/, "Invalid wallet address"),
});

// The full user row, so only for the wallet it belongs to.
export const GET = handle(async (req) => {
  const user = await requireWorldUser(req);

  try {
    const { searchParams } = new URL(req.url);
    const query = {
      walletAddress: searchParams.get("walletAddress"),
    };

    // Validate query parameters
    const { walletAddress } = userQuerySchema.parse(query);

    if (user.address.toLowerCase() !== walletAddress.toLowerCase()) {
      return fail("You can only read your own account.", 403);
    }

    const xpForNextLevel = getXpForNextLevel(user.xp);

    return NextResponse.json(
      {
        ...user,
        xpForNextLevel,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(error);

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }

    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
});

export const revalidate = 0;
