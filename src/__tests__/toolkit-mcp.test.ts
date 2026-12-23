import { handleRpc, searchTools, MCP_TOOLS, type ToolkitSource } from "@/lib/toolkit/mcp";
import { samplePayload } from "@/lib/toolkit/sample";

const payload = samplePayload(Date.parse("2026-12-24T00:00:00Z"));
const opened: string[] = [];
const src: ToolkitSource = {
  load: async () => payload,
  comments: async (t) => payload.talk.filter((m) => m.toolSlug === t.slug).map(({ author, comment, createdAt }) => ({ author, comment, createdAt })),
  agentOpened: async (t) => { opened.push(t.slug); },
};
const call = (method: string, params?: Record<string, unknown>, id: number | undefined = 1) =>
  handleRpc({ jsonrpc: "2.0", ...(id === undefined ? {} : { id }), method, params }, src);

describe("toolkit MCP", () => {
  it("answers initialize with the version the client asked for, or the newest", async () => {
    const a = await call("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "1" } });
    expect((a?.result as { protocolVersion: string }).protocolVersion).toBe("2025-03-26");
    const b = await call("initialize", { protocolVersion: "1999-01-01" });
    expect((b?.result as { protocolVersion: string }).protocolVersion).toBe("2025-06-18");
  });
  it("sends nothing back for notifications", async () => {
    expect(await handleRpc({ jsonrpc: "2.0", method: "notifications/initialized" }, src)).toBeNull();
  });
  it("lists only read-only tools", async () => {
    const r = await call("tools/list");
    const tools = (r?.result as { tools: typeof MCP_TOOLS }).tools;
    expect(tools.map((t) => t.name)).toEqual(["search_tools", "get_tool", "list_shelves"]);
    for (const t of tools) expect(t.annotations.readOnlyHint).toBe(true);
  });
  it("searches by words, shelf and checks, ranked", () => {
    const r = searchTools(payload, { query: "session keys" });
    expect(searchTools(payload, { shelf: "agents" }).tools.every((t) => t.shelf === "agents")).toBe(true);
    expect(r.tools.map((t) => t.slug)).toContain("zerodev-kernel");
    const rwa = searchTools(payload, { shelf: "rwa", checked_only: true, limit: 2 });
    expect(rwa.tools.length).toBe(2);
    expect(rwa.tools.every((t) => t.shelf === "rwa" && t.checked)).toBe(true);
    expect(searchTools(payload, { avalanche_only: true }).tools.every((t) => t.avalanche)).toBe(true);
  });
  it("gets one tool with its comments and counts the agent open", async () => {
    const r = await call("tools/call", { name: "get_tool", arguments: { slug: "avalanche-cli" } });
    const data = (r?.result as { structuredContent: { tool: { name: string }; latest_comments: unknown[] } }).structuredContent;
    expect(data.tool.name).toBe("Avalanche CLI");
    expect(data.latest_comments.length).toBeGreaterThan(0);
    expect(opened).toContain("avalanche-cli");
  });
 it("hides write tools without a key and refuses them", async () => {
    const r = await call("tools/call", { name: "dock_tool", arguments: { url: "https://x.org", summary: "something useful", shelf: "agents" } });
    expect((r?.result as { isError?: boolean }).isError).toBe(true);
  });
  it("offers write tools with a key and passes calls through", async () => {
    const seen: string[] = [];
    const keyed: ToolkitSource = {
      ...src,
      agent: {
        name: "bot",
        dock: async (i) => { seen.push("dock:" + String(i.url)); return { ok: true, slug: "x" }; },
        reportUseful: async (slug, note) => { seen.push(`report:${slug}:${note ?? ""}`); return { ok: true, counted: true, message: "Counted." }; },
      },
    };
    const list = await handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, keyed);
    expect((list?.result as { tools: { name: string }[] }).tools.map((t) => t.name)).toEqual(["search_tools", "get_tool", "list_shelves", "dock_tool", "report_useful"]);
    await handleRpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "dock_tool", arguments: { url: "https://x.org" } } }, keyed);
    await handleRpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "report_useful", arguments: { slug: " X402 ", note: "paid per call" } } }, keyed);
    expect(seen).toEqual(["dock:https://x.org", "report:x402:paid per call"]);
  });
  it("says so when a slug is unknown, and rejects unknown tools and methods", async () => {
    const r = await call("tools/call", { name: "get_tool", arguments: { slug: "nope" } });
    expect((r?.result as { isError?: boolean }).isError).toBe(true);
    expect((await call("tools/call", { name: "delete_everything", arguments: {} }))?.error?.code).toBe(-32602);
    expect((await call("resources/read"))?.error?.code).toBe(-32601);
    expect((await handleRpc({ id: 1, method: "ping" }, src))?.error?.code).toBe(-32600);
  });
});
