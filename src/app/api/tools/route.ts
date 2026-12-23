import { NextRequest, NextResponse } from "next/server";
import { serverFeatures } from "@/env";
import { viewerFromRequest } from "@/lib/world/viewer";
import { requireWorldUser, WorldError } from "@/lib/world/session";
import { validateDock } from "@/lib/toolkit/core";
import { DockError, dockTool, loadToolkit } from "@/lib/toolkit/server";
import { samplePayload } from "@/lib/toolkit/sample";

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
    const tool = await dockTool(me, parsed.value, "web");
    return NextResponse.json({ success: true, slug: tool.slug });
  } catch (error) {
    if (error instanceof WorldError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof DockError) return NextResponse.json({ error: error.message, slug: error.slug }, { status: error.status });
    console.error("Error docking tool:", error);
    return NextResponse.json({ error: "Failed to dock the tool" }, { status: 500 });
  }
}
