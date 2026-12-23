/**
 * Telescope's MCP server, read-only.
 *
 * Agents ask "which checked tool should I use for X?" and get the same
 * ranking people see on the homepage, with the signals an agent cannot get
 * from GitHub alone: how many people opened it this week, how many say it
 * works, and what they said about it.
 *
 * Stateless Streamable HTTP: every request is one JSON-RPC message (or a
 * batch) and every answer is plain JSON. No sessions, no server-sent
 * events, nothing written. The data comes in through `ToolkitSource`, so
 * this file runs in tests without a database.
 */
import { SHELVES, isChecked, isShelf, TOOLKIT } from "./core";
import type { ToolkitPayload, ToolView } from "./types";

export const MCP_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;
export const MCP_SERVER_INFO = { name: "telescope-toolkit", title: "Telescope toolkit", version: "0.1.0" } as const;

export interface ToolComment {
  author: string;
  comment: string;
  createdAt: string;
}

export interface ToolkitSource {
  load(): Promise<ToolkitPayload>;
  comments(tool: ToolView): Promise<ToolComment[]>;
  /** An agent pulled this tool up. Counts toward its opens, once per agent per day. */
  agentOpened?(tool: ToolView): Promise<void>;
}

type Id = string | number | null;
interface Request {
  jsonrpc?: string;
  id?: Id;
  method?: string;
  params?: Record<string, unknown>;
}
export interface RpcResponse {
  jsonrpc: "2.0";
  id: Id;
  result?: unknown;
  error?: { code: number; message: string };
}

const INSTRUCTIONS =
  "Telescope ranks crypto tools and GitHub repos (blockchain, RWA, crypto; many built for Avalanche) by what people actually use. " +
  "Use search_tools to find tools for a job, then get_tool for its link and what people said about it. " +
  `A tool is 'checked' once ${TOOLKIT.checksToCount} people say it works; prefer checked tools. Read-only: you cannot vote or post here.`;

export const MCP_TOOLS = [
  {
    name: "search_tools",
    title: "Search tools",
    description:
      "Find apps and GitHub repos for a job, ranked by value: opens in the last 7 days, then 'works for me' checks, then upvotes. Filter by shelf, Avalanche-native, or checked only.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to match in the name, summary or tags, e.g. 'session keys' or 'tokenize'." },
        shelf: { type: "string", enum: Object.keys(SHELVES), description: "blockchain, rwa or crypto." },
        avalanche_only: { type: "boolean", description: "Only tools built for Avalanche." },
        checked_only: { type: "boolean", description: `Only tools ${TOOLKIT.checksToCount}+ people say work.` },
        sort: { type: "string", enum: ["value", "used", "new"], description: "value (default), used (most opened this week) or new." },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "Default 10." },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_tool",
    title: "Get a tool",
    description: "One tool by its slug from search_tools: link, kind, shelf, usage and check counts, and the latest comments people left about it.",
    inputSchema: {
      type: "object",
      properties: { slug: { type: "string", description: "The tool's slug, e.g. 'foundry'." } },
      required: ["slug"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_shelves",
    title: "List shelves",
    description: "The shelves (blockchain, rwa, crypto), how many tools each has, and toolkit totals.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
] as const;

/** What an agent sees for one tool. No voter, checker or docker identities. */
export function toolCard(t: ToolView) {
  return {
    slug: t.slug,
    name: t.name,
    url: t.url,
    kind: t.kind,
    shelf: t.shelf,
    tags: t.tags,
    summary: t.summary,
    avalanche: t.avalanche,
    opens_7d: t.uses7d,
    opens_prev_7d: t.usesPrev7d,
    checks: t.checks,
    checked: isChecked(t.checks),
    upvotes: t.upvotes,
    comments: t.comments,
    docked_at: t.createdAt,
  };
}

function text(data: unknown, isError = false) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data, ...(isError ? { isError: true } : {}) };
}

export function searchTools(payload: ToolkitPayload, args: Record<string, unknown>) {
  const q = typeof args.query === "string" ? args.query.trim().toLowerCase() : "";
  const words = q.split(/\s+/).filter(Boolean);
  const shelf = isShelf(args.shelf) ? args.shelf : null;
  const limit = Math.min(50, Math.max(1, Number.isFinite(Number(args.limit)) ? Math.floor(Number(args.limit)) : 10));
  let list = payload.tools.filter(
    (t) =>
      (!shelf || t.shelf === shelf) &&
      (args.avalanche_only !== true || t.avalanche) &&
      (args.checked_only !== true || isChecked(t.checks)) &&
      words.every((w) => `${t.name} ${t.summary} ${t.tags.join(" ")} ${t.kind} ${t.shelf}`.toLowerCase().includes(w))
  );
  if (args.sort === "used") list = [...list].sort((a, b) => b.uses7d - a.uses7d);
  else if (args.sort === "new") list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  else list = [...list].sort((a, b) => b.score - a.score);
  return { sample: payload.sample, total: list.length, tools: list.slice(0, limit).map(toolCard) };
}

async function callTool(source: ToolkitSource, name: string, args: Record<string, unknown>) {
  const payload = await source.load();
  if (name === "search_tools") return text(searchTools(payload, args));
  if (name === "list_shelves") {
    return text({
      sample: payload.sample,
      shelves: (Object.keys(SHELVES) as (keyof typeof SHELVES)[]).map((k) => ({ shelf: k, label: SHELVES[k], tools: payload.tools.filter((t) => t.shelf === k).length })),
      totals: { tools: payload.totals.tools, opens_7d: payload.totals.uses7d, checked: payload.totals.checked, comments_24h: payload.totals.talk24h },
    });
  }
  if (name === "get_tool") {
    const slug = typeof args.slug === "string" ? args.slug.trim().toLowerCase() : "";
    const tool = payload.tools.find((t) => t.slug === slug);
    if (!tool) return text({ error: `No tool with slug '${slug}'. Use search_tools to find one.` }, true);
    const [comments] = await Promise.all([source.comments(tool), source.agentOpened?.(tool).catch(() => {})]);
    return text({ sample: payload.sample, tool: toolCard(tool), latest_comments: comments.slice(0, 10) });
  }
  return null;
}

/** Handle one JSON-RPC message. Notifications get no answer (null). */
export async function handleRpc(msg: unknown, source: ToolkitSource): Promise<RpcResponse | null> {
  const req = (msg && typeof msg === "object" ? msg : {}) as Request;
  const id: Id = req.id === undefined ? null : req.id;
  const isNotification = req.id === undefined;
  const ok = (result: unknown): RpcResponse => ({ jsonrpc: "2.0", id, result });
  const fail = (code: number, message: string): RpcResponse => ({ jsonrpc: "2.0", id, error: { code, message } });

  if (req.jsonrpc !== "2.0" || typeof req.method !== "string") return isNotification ? null : fail(-32600, "Invalid request");
  if (isNotification) return null;

  switch (req.method) {
    case "initialize": {
      const asked = String(req.params?.protocolVersion ?? "");
      const version = (MCP_PROTOCOL_VERSIONS as readonly string[]).includes(asked) ? asked : MCP_PROTOCOL_VERSIONS[0];
      return ok({ protocolVersion: version, capabilities: { tools: { listChanged: false } }, serverInfo: MCP_SERVER_INFO, instructions: INSTRUCTIONS });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: MCP_TOOLS });
    case "tools/call": {
      const name = String(req.params?.name ?? "");
      const args = (req.params?.arguments && typeof req.params.arguments === "object" ? req.params.arguments : {}) as Record<string, unknown>;
      try {
        const result = await callTool(source, name, args);
        return result ? ok(result) : fail(-32602, `Unknown tool: ${name}`);
      } catch {
        return ok(text({ error: "The toolkit could not be read just now. Try again shortly." }, true));
      }
    }
    case "resources/list":
      return ok({ resources: [] });
    case "prompts/list":
      return ok({ prompts: [] });
    default:
      return fail(-32601, `Method not found: ${req.method}`);
  }
}
