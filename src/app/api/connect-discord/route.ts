import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyMessage } from "viem";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  
  try {
    
    // Get the current session to access Discord user ID
    const session = await getServerSession(authOptions);

    const discordId = session?.discordUser?.id;
    const username = session?.discordUser?.username;

    if (!discordId) {
      console.error("❌ No Discord ID found in session");
      return NextResponse.json(
        { error: "No Discord ID found in session" },
        { status: 400 }
      );
    }

    // Check if Discord ID is already linked to another wallet
    const existingUser = await prisma.user.findFirst({
      where: { discordId },
    });

    if (existingUser) {
      return NextResponse.json(
        { 
          error: "This Discord account is already connected to another wallet",
          connectedWallet: existingUser.address 
        },
        { status: 400 }
      );
    }

    const { signature, address, message } = await req.json();

    // Verify the signature
    const isValid = await verifyMessage({
      address,
      message,
      signature,
    });

    if (!isValid) {
      console.error("❌ Invalid signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    // Update the user record

    // Add more detailed logging for the database operation
    const user = await prisma.user.upsert({
      where: { address },
      create: {
        address,
        xp: 0,
        level: 1,
        streak: 0,
        longestStreak: 0,
        discordId,
        username,
      },
      update: {
        discordId,
        username,
      },
    });

    return NextResponse.json({ 
      success: true, 
      user,
      message: "Discord account connected successfully" 
    });
  } catch (error) {
    console.error("\n❌ ERROR IN DISCORD CONNECT API:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    });
    throw error;
  }
} 