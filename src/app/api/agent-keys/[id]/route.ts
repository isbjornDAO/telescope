import { NextRequest, NextResponse } from "next/server";
import { serverFeatures } from "@/env";
import { requireWorldUser, WorldError } from "@/lib/world/session";
import { revokeAgentKey } from "@/lib/toolkit/agents";

export const dynamic = "force-dynamic";

/** Revoke one of your keys. It stops working on the agent's next call. */
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  if (!serverFeatures().database) return NextResponse.json({ error: "Agent keys are off on this preview." }, { status: 503 });
  try {
    const me = (await requireWorldUser(request)).address;
    if (!/^[a-f0-9]{24}$/i.test(params.id)) return NextResponse.json({ error: "Key not found" }, { status: 404 });
    const done = await revokeAgentKey(me, params.id);
    return done ? NextResponse.json({ revoked: true }) : NextResponse.json({ error: "Key not found" }, { status: 404 });
  } catch (error) {
    if (error instanceof WorldError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error revoking agent key:", error);
    return NextResponse.json({ error: "Failed to revoke the key" }, { status: 500 });
  }
}
