import { NextRequest, NextResponse } from "next/server";
import { hasPlatformAdminSession } from "@/lib/world/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return NextResponse.json({ isAdmin: await hasPlatformAdminSession(request) });
  } catch (error) {
    console.error("Error checking admin status:", error);
    return NextResponse.json({ isAdmin: false }, { status: 500 });
  }
}
