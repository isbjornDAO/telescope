import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverFeatures } from "@/env";
import { TOOLKIT, utcDay, validateDock } from "@/lib/toolkit/core";
import { agentDocksToday, agentFromHeader, reportUseful, type Agent } from "@/lib/toolkit/agents";
import { handleRpc, type ToolkitSource } from "@/lib/toolkit/mcp";
import { DockError, anonVisitor, dockTool, isUniqueViolation, loadToolComments, loadToolkit } from "@/lib/toolkit/server";
import { samplePayload } from "@/lib/toolkit/sample";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Protocol-Version, Mcp-Session-Id",
};

/**
 * MCP server for the toolkit, at /api/mcp. Without a key it is read-only:
 * agents read what a signed-out visitor could, and the only thing recorded
 * is that an agent opened a tool (a salted daily hash, never an IP). With an
 * agent key (Authorization: Bearer tsk_...) it also offers dock_tool and
 * report_useful, which count for the key owner's wallet.
 */
function source(request: NextRequest, agent: Agent | null): ToolkitSource {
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
      const visitor = agent ? `key:${agent.keyId}` : anonVisitor(ip, `agent|${request.headers.get("user-agent") || ""}`, day).replace("anon:", "agent:");
      const row = await prisma.tool.findUnique({ where: { slug: tool.slug }, select: { id: true } });
      if (!row) return;
      try {
        await prisma.toolUse.create({ data: { toolId: row.id, visitor, day, via: "agent" } });
        await prisma.tool.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
      } catch (e) {
        if (!isUniqueViolation(e)) throw e;
      }
    },
    agent: agent
      ? {
          name: agent.name,
          dock: async (input) => {
            const parsed = validateDock(input as never);
            if (!parsed.ok) return parsed;
            if ((await agentDocksToday(agent.address)) >= TOOLKIT.agentDocksPerDay) {
              return { ok: false as const, error: `This wallet's agents can add ${TOOLKIT.agentDocksPerDay} tools a day.` };
            }
            try {
              const tool = await dockTool(agent.address, parsed.value, "agent");
              return { ok: true as const, slug: tool.slug };
            } catch (e) {
              if (e instanceof DockError) return { ok: false as const, error: e.message + (e.slug ? ` (slug: ${e.slug})` : "") };
              throw e;
            }
          },
          reportUseful: (slug, note) => reportUseful(agent, slug, note),
        }
      : undefined,
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400, headers: CORS });
  }
  const agent = serverFeatures().database ? await agentFromHeader(request.headers.get("authorization")).catch(() => null) : null;
  const src = source(request, agent);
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
