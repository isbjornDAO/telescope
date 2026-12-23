import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { calculateLevel } from "@/lib/xp";
import { findOrCreateByAddress } from "@/lib/world/session";
import { canReadThread, readablePosts } from "@/lib/world/forum-access";
import type { Viewer } from "@/lib/world/audience";
import { TOOLKIT, isShelf, slugify, valueScore, type DockResult, type Shelf, type ToolKind } from "./core";
import type { ToolTalk, ToolView, ToolkitPayload } from "./types";

const DAY = 864e5;

/** The board every tool's conversation lives on. Created on first use. */
export async function ensureToolsBoard() {
  return prisma.board.upsert({
    where: { name: TOOLKIT.boardName },
    create: { name: TOOLKIT.boardName, title: "Tools", description: "Talk about the apps and repos in the toolkit." },
    update: {},
  });
}

/** Add points (stored as XP) to a wallet, keeping its level in step. */
export async function addPoints(address: string, points: number) {
  if (points <= 0) return;
  const user = await findOrCreateByAddress(address);
  const xp = (user.xp ?? 0) + points;
  await prisma.user.update({ where: { id: user.id }, data: { xp, level: calculateLevel(xp) } });
}

/** Stable key for a signed-out visitor, per day, without storing their IP. */
export function anonVisitor(ip: string, ua: string, day: string) {
  const salt = process.env.POSTER_SALT || process.env.NEXTAUTH_SECRET || "telescope-tools";
  return "anon:" + createHash("sha256").update(`${salt}|${ip}|${ua}|${day}`).digest("hex").slice(0, 24);
}

async function countUses(since: Date, until?: Date) {
  const rows = await prisma.toolUse.groupBy({
    by: ["toolId"],
    where: { createdAt: until ? { gte: since, lt: until } : { gte: since } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.toolId, r._count._all]));
}

function authorOf(post: { anonymous: boolean; posterId: string; walletAddress: string | null }) {
  if (post.anonymous === false && post.walletAddress) return `${post.walletAddress.slice(0, 6)}…${post.walletAddress.slice(-4)}`;
  return `Anon ${post.posterId}`;
}

type ToolRow = Awaited<ReturnType<typeof prisma.tool.findMany>>[number];

export function toView(t: ToolRow, extra: { uses7d: number; usesPrev7d: number; comments: number; voted: boolean; checkedByMe: boolean; me?: string }, now: number): ToolView {
  return {
    slug: t.slug,
    name: t.name,
    url: t.url,
    kind: (t.kind === "repo" ? "repo" : "app") as ToolKind,
    shelf: (isShelf(t.shelf) ? t.shelf : "crypto") as Shelf,
    tags: t.tags,
    summary: t.summary,
    avalanche: t.avalanche,
    upvotes: t.upvotes,
    checks: t.checks,
    agentReports: t.agentReports,
    uses7d: extra.uses7d,
    usesPrev7d: extra.usesPrev7d,
    comments: extra.comments,
    threadId: t.threadId,
    createdAt: t.createdAt.toISOString(),
    lastUsedAt: t.lastUsedAt ? t.lastUsedAt.toISOString() : null,
    score: valueScore({ uses7d: extra.uses7d, checks: t.checks, upvotes: t.upvotes, agentReports: t.agentReports, createdAt: t.createdAt }, now),
    voted: extra.voted,
    checkedByMe: extra.checkedByMe,
    mine: !!extra.me && t.dockedBy === extra.me,
  };
}

/** Everything the toolkit home needs, in one read. */
export async function loadToolkit(viewer: Viewer): Promise<ToolkitPayload> {
  const now = Date.now();
  const me = viewer.address?.toLowerCase();
  const tools = await prisma.tool.findMany({ where: { hidden: false } });
  const ids = tools.map((t) => t.id);

  const [uses7, usesPrev, threads, votes, checks] = await Promise.all([
    countUses(new Date(now - 7 * DAY)),
    countUses(new Date(now - 14 * DAY), new Date(now - 7 * DAY)),
    prisma.thread.findMany({
      where: { id: { in: tools.map((t) => t.threadId).filter((x): x is string => !!x) } },
      include: { board: { select: { audience: true } } },
    }),
    me ? prisma.toolVote.findMany({ where: { address: me, toolId: { in: ids } }, select: { toolId: true } }) : [],
    me ? prisma.toolCheck.findMany({ where: { address: me, toolId: { in: ids } }, select: { toolId: true } }) : [],
  ]);

  const voted = new Set(votes.map((v) => v.toolId));
  const checked = new Set(checks.map((c) => c.toolId));
  const readable = threads.filter((th) => canReadThread(th, th.board.audience, viewer).allowed);
  const threadById = new Map(readable.map((th) => [th.id, th]));

  const views = tools
    .map((t) =>
      toView(
        t,
        {
          uses7d: uses7.get(t.id) ?? 0,
          usesPrev7d: usesPrev.get(t.id) ?? 0,
          comments: t.threadId ? threadById.get(t.threadId)?.replyCount ?? 0 : 0,
          voted: voted.has(t.id),
          checkedByMe: checked.has(t.id),
          me,
        },
        now
      )
    )
    .sort((a, b) => b.score - a.score);

  // Latest conversation across every tool the reader may read.
  const toolByThread = new Map(tools.filter((t) => t.threadId).map((t) => [t.threadId as string, t]));
  const posts = readable.length
    ? await prisma.post.findMany({
        where: { threadId: { in: readable.map((th) => th.id) } },
        orderBy: { createdAt: "desc" },
        take: 40,
      })
    : [];
  const talk: ToolTalk[] = [];
  for (const th of readable) {
    const mine = posts.filter((p) => p.threadId === th.id);
    for (const p of readablePosts(mine, th.board.audience, th.audience, viewer)) {
      if ("withheld" in p) continue;
      const tool = toolByThread.get(th.id);
      if (!tool) continue;
      talk.push({
        id: p.id,
        toolSlug: tool.slug,
        toolName: tool.name,
        author: authorOf(p),
        comment: p.comment.length > 280 ? p.comment.slice(0, 277) + "…" : p.comment,
        createdAt: p.createdAt.toISOString(),
      });
    }
  }
  talk.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    sample: false,
    tools: views,
    totals: {
      tools: views.length,
      uses7d: views.reduce((s, t) => s + t.uses7d, 0),
      checked: views.filter((t) => t.checks >= TOOLKIT.checksToCount).length,
      talk24h: talk.filter((x) => now - new Date(x.createdAt).getTime() < DAY).length,
    },
    talk: talk.slice(0, 20),
  };
}

export function isUniqueViolation(e: unknown) {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
}

/** Latest comments on one tool that a signed-out reader may see. Used by the MCP server. */
export async function loadToolComments(threadId: string | null, take = 10) {
  if (!threadId) return [];
  const thread = await prisma.thread.findUnique({ where: { id: threadId }, include: { board: { select: { audience: true } } } });
  if (!thread || !canReadThread(thread, thread.board.audience, {}).allowed) return [];
  const posts = await prisma.post.findMany({ where: { threadId }, orderBy: { createdAt: "desc" }, take });
  return readablePosts(posts, thread.board.audience, thread.audience, {})
    .filter((p): p is Exclude<typeof p, { withheld: true }> => !("withheld" in p))
    .map((p) => ({ author: authorOf(p), comment: p.comment, createdAt: p.createdAt.toISOString() }));
}

export class DockError extends Error {
  status: number;
  slug?: string;
  constructor(message: string, status: number, slug?: string) {
    super(message);
    this.status = status;
    this.slug = slug;
  }
}

/**
 * Put a tool in the kit for a wallet, with its conversation thread. Shared
 * by the web form and by agents, so both follow the same rules.
 */
export async function dockTool(me: string, value: Extract<DockResult, { ok: true }>["value"], via: "web" | "agent" = "web") {
  const { url, name, summary, shelf, tags, avalanche } = value;
  const existing = await prisma.tool.findUnique({ where: { urlKey: url.key }, select: { slug: true, name: true } });
  if (existing) throw new DockError(`${existing.name} is already in the toolkit. Upvote it instead.`, 409, existing.slug);

  let slug = slugify(name);
  if (await prisma.tool.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const board = await ensureToolsBoard();
  const posterId = createHash("md5")
    .update(me + board.name + (process.env.POSTER_SALT || "telescope-salt"))
    .digest("hex")
    .substring(0, 8);

  try {
    return await prisma.$transaction(async (tx) => {
      const thread = await tx.thread.create({ data: { boardId: board.id, subject: name, ownerAddress: me } });
      await tx.post.create({
        data: { threadId: thread.id, comment: `${summary}\n${url.href}`, walletAddress: me, posterId, isOp: false, anonymous: true },
      });
      await tx.board.update({ where: { id: board.id }, data: { totalThreadsCreated: { increment: 1 } } });
      return tx.tool.create({
        data: { slug, name, url: url.href, urlKey: url.key, kind: url.kind, shelf, tags, summary, avalanche, dockedBy: me, dockedVia: via, threadId: thread.id },
      });
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new DockError("That tool was just docked by someone else.", 409);
    throw e;
  }
}

/** Post a comment into a tool's thread for a wallet, anonymously, as the forum would. */
export async function postToolComment(me: string, threadId: string, comment: string) {
  const board = await ensureToolsBoard();
  const posterId = createHash("md5")
    .update(me + board.name + (process.env.POSTER_SALT || "telescope-salt"))
    .digest("hex")
    .substring(0, 8);
  await prisma.$transaction([
    prisma.post.create({ data: { threadId, comment, walletAddress: me, posterId, isOp: false, anonymous: true } }),
    prisma.thread.update({ where: { id: threadId }, data: { bumpedAt: new Date(), replyCount: { increment: 1 } } }),
  ]);
}
