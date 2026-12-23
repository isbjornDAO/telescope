import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverFeatures } from "@/env";
import { utcDay } from "@/lib/toolkit/core";
import { handleRpc, type ToolkitSource } from "@/lib/toolkit/mcp";
import { anonVisitor, isUniqueViolation, loadToolComments, loadToolkit } from "@/lib/toolkit/server";
import { samplePayload } from "@/lib/toolkit/sample";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id",
};

/**
 * Read-only MCP server for the toolkit, at /api/mcp. Connect any MCP client
 * to it over HTTP. Agents read exactly what a signed-out visitor could read;
 * the only thing recorded is that an agent opened a tool (a salted daily
 * hash, never an IP), which counts toward that tool's ranking.
 */
function source(request: NextRequest): ToolkitSource {
  if (!serverFeatures().database) {
    const payload = samplePayload();
    return {
      load: async () => payload,
      comments: async (tool) => payload.talk.filter((m) => m.toolSlug === tool.slug).map(({ author, comment, createdAt }) => ({ author, comment, createdAt })),
    };
  }
  let cached: ReturnType<typeof loadToolkit> | null = null;
  return {
    load: () => (cached ??= loadToolkit({})),
    comments: (tool) => loadToolComments(tool.threadId),
    agentOpened: async (tool) => {
      const day = utcDay();
      const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
      const visitor = anonVisitor(ip, `agent|${request.headers.get("user-agent") || ""}`, day).replace("anon:", "agent:");
      const row = await prisma.tool.findUnique({ where: { slug: tool.slug }, select: { id: true } });
      if (!row) return;
      try {
        await prisma.toolUse.create({ data: { toolId: row.id, visitor, day, via: "agent" } });
        await prisma.tool.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
      } catch (e) {
        if (!isUniqueViolation(e)) throw e;
      }
    },
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400, headers: CORS });
  }
  const src = source(request);
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map((m) => handleRpc(m, src)))).filter(Boolean);
    return out.length ? NextResponse.json(out, { headers: CORS }) : new NextResponse(null, { status: 202, headers: CORS });
  }
  const res = await handleRpc(body, src);
  return res ? NextResponse.json(res, { headers: CORS }) : new NextResponse(null, { status: 202, headers: CORS });
}

/** No server-sent events: this server only answers requests. */
export async function GET() {
  return new NextResponse("Telescope MCP: POST JSON-RPC here.", { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
