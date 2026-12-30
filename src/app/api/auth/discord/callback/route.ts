import { NextRequest } from "next/server";
import { verifyMessage } from "viem";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET(req: NextRequest) {

  try {

    // Get URL parameters using URL API instead of nextUrl
    const url = new URL(req.url);
    const state = url.searchParams.get("state");

    if (!state) {
      console.error("❌ Missing state parameter");
      return new Response("Missing state parameter", { status: 400 });
    }

    // Parse the state to get signature, address, and message
    const { signature, address, message } = JSON.parse(state);

    // Verify the signature
    const isValid = await verifyMessage({
      address,
      message,
      signature,
    });

    if (!isValid) {
      console.error("❌ Invalid signature");
      return new Response("Invalid signature", { status: 400 });
    }

    // Get the Discord user ID from the session
    const session = await getServerSession(authOptions);

    const discordId = session?.discordUser?.id;

    if (!discordId) {
      console.error("❌ No Discord ID found in session");
      return new Response("No Discord ID found in session", { status: 400 });
    }


    return new Response("Discord authentication successful", { status: 200 });
  } catch (error) {
    console.error("\n❌ ERROR IN DISCORD CALLBACK API:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    });
    throw error;
  }
}

export const dynamic = "force-dynamic";
