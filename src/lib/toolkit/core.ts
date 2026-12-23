/**
 * Toolkit rules. Pure functions only, so they are tested without a database.
 *
 * Ranking is about value to people who come back daily: what others actually
 * opened this week counts most, then checks (someone ran it and says it
 * works), then upvotes. Age decays the score so the board moves.
 */

export const SHELVES = {
  agents: "Agents",
  blockchain: "Blockchain",
  rwa: "RWA",
  crypto: "Crypto",
} as const;
export type Shelf = keyof typeof SHELVES;
export const isShelf = (s: unknown): s is Shelf => typeof s === "string" && s in SHELVES;

/** Every tunable number for the toolkit lives here. */
export const TOOLKIT = {
  checksToCount: 3, // a tool counts as checked once this many other people say it works
  pointsDockChecked: 10, // to the person who docked it, once
  pointsCheck: 2, // to the person who checked
  checkPointsPerDay: 5, // checks per day that earn points
  weightUse: 3,
  weightCheck: 2,
  weightVote: 1,
  gravity: 1.4, // how fast age pulls a tool down
  boardName: "tools",
  pointsAgentReport: 1, // to the docker, per distinct wallet whose agent says the tool helped
  agentReportsPerDay: 50, // per key
  agentDocksPerDay: 10, // per wallet, through agents
  maxKeysPerWallet: 5,
  weightAgentReport: 2,
  maxSummary: 110,
  maxName: 40,
  maxTags: 3,
} as const;

export type ToolKind = "repo" | "app";

export interface ParsedUrl {
  href: string;
  key: string;
  kind: ToolKind;
  /** owner/repo for GitHub links */
  repo: string | null;
  suggestedName: string;
}

/** Accept only http(s) links. GitHub owner/repo links dock as repos; anything else as an app. */
export function parseToolUrl(raw: string): ParsedUrl | null {
  let u: URL;
  try {
    u = new URL(String(raw).trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (!host.includes(".")) return null;
  const parts = u.pathname.split("/").filter(Boolean);
  const isRepo = host === "github.com" && parts.length >= 2;
  const repo = isRepo ? `${parts[0]}/${parts[1].replace(/\.git$/, "")}` : null;
  const path = isRepo ? `/${repo}` : u.pathname.replace(/\/+$/, "");
  const key = (host + path).toLowerCase();
  const href = isRepo ? `https://github.com/${repo}` : `https://${host}${path}`;
  const suggestedName = isRepo ? repo!.split("/")[1] : host.split(".")[0];
  return { href, key, kind: isRepo ? "repo" : "app", repo, suggestedName };
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 48) || "tool"
  );
}

export function cleanTags(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : String(raw ?? "").split(",");
  const out: string[] = [];
  for (const t of list) {
    const s = String(t).toLowerCase().replace(/[^a-z0-9 -]/g, "").trim().slice(0, 20);
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= TOOLKIT.maxTags) break;
  }
  return out;
}

export interface DockInput {
  url: string;
  name: string;
  summary: string;
  shelf: string;
  tags?: unknown;
  avalanche?: unknown;
}

export type DockResult =
  | { ok: true; value: { url: ParsedUrl; name: string; summary: string; shelf: Shelf; tags: string[]; avalanche: boolean } }
  | { ok: false; error: string };

export function validateDock(input: Partial<DockInput>): DockResult {
  const url = parseToolUrl(input.url ?? "");
  if (!url) return { ok: false, error: "Paste a full https link to the repo or app." };
  const name = String(input.name ?? "").trim() || url.suggestedName;
  if (name.length > TOOLKIT.maxName) return { ok: false, error: `Keep the name under ${TOOLKIT.maxName} characters.` };
  const summary = String(input.summary ?? "").trim();
  if (summary.length < 8) return { ok: false, error: "Say in one line what it helps people do." };
  if (summary.length > TOOLKIT.maxSummary) return { ok: false, error: `Keep the line under ${TOOLKIT.maxSummary} characters.` };
  if (!isShelf(input.shelf)) return { ok: false, error: "Pick a shelf: Agents, Blockchain, RWA or Crypto." };
  return {
    ok: true,
    value: { url, name, summary, shelf: input.shelf, tags: cleanTags(input.tags), avalanche: input.avalanche === true },
  };
}

export interface RankInput {
  agentReports?: number;
  uses7d: number;
  checks: number;
  upvotes: number;
  createdAt: Date | string;
}

/** Higher is more valuable right now. */
export function valueScore(t: RankInput, now = Date.now()): number {
  const ageH = Math.max(0, (now - new Date(t.createdAt).getTime()) / 36e5);
  const raw = t.uses7d * TOOLKIT.weightUse + t.checks * TOOLKIT.weightCheck + t.upvotes * TOOLKIT.weightVote + (t.agentReports ?? 0) * TOOLKIT.weightAgentReport;
  // Age only slows a tool down; it never sinks a well-used one below a new
  // one nobody opened. The +1 keeps a fresh dock visible for a day or two.
  return (raw + 1) / Math.pow(ageH / 24 + 2, TOOLKIT.gravity / 3);
}

export const isChecked = (checks: number) => checks >= TOOLKIT.checksToCount;

/** Points for a check, given how many checks this person already made today. */
export function pointsForCheck(checksToday: number): number {
  return checksToday < TOOLKIT.checkPointsPerDay ? TOOLKIT.pointsCheck : 0;
}

/** True exactly once: the check that takes a tool to the threshold, and only if not yet paid. */
export function shouldPayDocker(checksAfter: number, alreadyPaid: boolean): boolean {
  return !alreadyPaid && checksAfter >= TOOLKIT.checksToCount;
}

export function utcDay(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

/** Change over the week before, as a whole percent. Null when there is nothing to compare with. */
export function trend(thisWeek: number, lastWeek: number): number | null {
  if (lastWeek <= 0) return thisWeek > 0 ? null : 0;
  return Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
}

export const AGENT_KEY_PREFIX = "tsk_";

/** Pull a key out of an Authorization header. Anything else is no key. */
export function bearerKey(header: string | null | undefined): string | null {
  const m = /^Bearer\s+(tsk_[A-Za-z0-9_-]{20,80})\s*$/.exec(header ?? "");
  return m ? m[1] : null;
}

/** Points to the docker when an agent says a tool helped. Never for your own tool. */
export function pointsForAgentReport(ownerAddress: string, dockedBy: string, firstFromThisWallet: boolean): number {
  if (!firstFromThisWallet) return 0;
  if (ownerAddress.toLowerCase() === dockedBy.toLowerCase()) return 0;
  return TOOLKIT.pointsAgentReport;
}

export function cleanKeyName(raw: unknown): string {
  return String(raw ?? "").replace(/[^\w .-]/g, "").trim().slice(0, 32) || "My agent";
}
