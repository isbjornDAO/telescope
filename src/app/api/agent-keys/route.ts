import { NextRequest, NextResponse } from "next/server";
import { serverFeatures } from "@/env";
import { requireWorldUser, WorldError } from "@/lib/world/session";
import { createAgentKey, listAgentKeys } from "@/lib/toolkit/agents";

export const dynamic = "force-dynamic";

/** Your agent keys. Never returns a working key, only its first characters. */
export async function GET(request: NextRequest) {
  if (!serverFeatures().database) return NextResponse.json({ keys: [], disabled: true });
  try {
    const me = (await requireWorldUser(request)).address;
    return NextResponse.json({ keys: await listAgentKeys(me) });
  } catch (error) {
    if (error instanceof WorldError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error listing agent keys:", error);
    return NextResponse.json({ error: "Failed to list keys" }, { status: 500 });
  }
}

/** Make a key. The full key is in this answer and nowhere else, ever. */
export async function POST(request: NextRequest) {
  if (!serverFeatures().database) return NextResponse.json({ error: "Agent keys are off on this preview: it has no database." }, { status: 503 });
  try {
    const me = (await requireWorldUser(request)).address;
    const body = await request.json().catch(() => ({}));
    const r = await createAgentKey(me, (body as { name?: unknown }).name);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
    return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof WorldError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error creating agent key:", error);
    return NextResponse.json({ error: "Failed to create a key" }, { status: 500 });
  }
}
