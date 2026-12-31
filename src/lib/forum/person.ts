import type { Post, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { FORUM_BOARDS, RETIRED } from "@/lib/forum-boards";
import { EVENT_KEPT, eventView } from "@/lib/live";
import type { Viewer } from "@/lib/world/audience";
import { canReadThread, readablePosts } from "@/lib/world/forum-access";
import { isUnderNews } from "./about";
import { labelOf, viewThreads, withBoard } from "./stream";
import type { CommentPage, EventView, StreamPage } from "./types";

/**
 * What one person said, for their profile. All of it starts from posts they signed and did not take back, and each
 * one passes the same checks as in the stream for whoever is reading.
 *
 * A post is the signed first post of a conversation. Everything else they signed is a comment, wherever it stands.
 * A person's own conversations get no other treatment and no other mark, so the two lists never differ in a way that
 * says something about an anonymous post.
 */
const ADDRESS = /^0x[0-9a-f]{40}$/i;
const BATCH = 40;

/**
 * Letter case never matters in an address, and older posts kept the one the wallet gave.
 *
 * It does not ask about `removed`. MongoDB keeps no such field on a post nobody took back, and there a question like
 * "not removed" finds nothing at all, so every profile came up empty. `mayRead` drops what was taken back instead.
 */
const signedBy = (address: string) =>
  ({ walletAddress: { equals: address, mode: "insensitive" }, anonymous: false }) satisfies Prisma.PostWhereInput;

const withThread = { thread: { include: withBoard } } satisfies Prisma.PostInclude;
type Signed = Prisma.PostGetPayload<{ include: typeof withThread }>;

/** Just what the checks look at, so the shorter lists below can ask for less. */
interface Placed {
  id: string;
  walletAddress: string;
  audience: unknown;
  removed: string | null;
  thread: { id: string; deleted: boolean; audience: unknown; ownerAddress: string | null; board: { name: string; audience: unknown } };
}
const placed = {
  id: true, threadId: true, walletAddress: true, audience: true, removed: true,
  thread: { select: { id: true, deleted: true, audience: true, ownerAddress: true, board: { select: { name: true, audience: true } } } },
} satisfies Prisma.PostSelect;
const EVERYONE: Viewer = {};

function mayRead(post: Placed, viewer: Viewer) {
  const { thread } = post;
  if (thread.deleted || RETIRED.has(thread.board.name) || !canReadThread(thread, thread.board.audience, viewer).allowed) return false;
  return !("withheld" in readablePosts([post], thread.board.audience, thread.audience, viewer)[0]);
}

/** Signed posts that everybody can read: one person's, or everyone's. For counting, so without the words. */
export async function openPosts(address?: string) {
  const { walletAddress, ...stands } = signedBy(address ?? "");
  const posts = await prisma.post.findMany({ where: { ...stands, ...(address && { walletAddress }) }, select: placed });
  return posts.filter((p) => mayRead(p, EVERYONE));
}

async function firstPosts(threads: string[]) {
  const ids = Array.from(new Set(threads));
  const firsts = await Promise.all(ids.map((threadId) => prisma.post.findFirst({ where: { threadId }, orderBy: { createdAt: "asc" } })));
  return new Map(ids.map((id, i) => [id, firsts[i]]));
}

interface Ask {
  /** The person's address. Anything else finds nobody. */
  by: string;
  viewer: Viewer;
  before?: Date | null;
  limit?: number;
}

/** Newest first. It reads on past what this reader may not open, so a short page never says that something is hidden. */
async function signed({ by, viewer, before = null, limit = 10 }: Ask, wanted: "post" | "comment") {
  const found: { post: Signed; first: Post | null }[] = [];
  let cut = before;
  while (ADDRESS.test(by) && found.length <= limit) {
    const rows: Signed[] = await prisma.post.findMany({
      where: { ...signedBy(by), ...(cut && { createdAt: { lt: cut } }) },
      orderBy: { createdAt: "desc" },
      take: BATCH,
      include: withThread,
    });
    const open = rows.filter((p) => mayRead(p, viewer));
    const firsts = await firstPosts(open.map((p) => p.threadId));
    for (const post of open) {
      const first = firsts.get(post.threadId) ?? null;
      const started = post.isOp && first?.id === post.id && !isUnderNews(post.thread.about);
      if (started === (wanted === "post")) found.push({ post, first });
    }
    if (rows.length < BATCH) break;
    cut = rows[rows.length - 1].createdAt;
  }
  const page = found.slice(0, limit);
  return { page, next: found.length > limit ? page[limit - 1].post.createdAt.toISOString() : null };
}

/** The conversations they started under their own name, as in the stream. */
export async function postsBy(ask: Ask): Promise<StreamPage> {
  const { page, next } = await signed(ask, "post");
  const views = await viewThreads(page.map(({ post }) => post.thread), ask.viewer);
  return { items: page.map(({ post }) => views.get(post.threadId)!), next };
}

const LONG = 140;

/** What a conversation is called, or how it begins when it has no name. */
function titleOf({ id, thread }: Signed, first: Post | null, viewer: Viewer): string | null {
  if (thread.subject?.trim()) return thread.subject.trim();
  if (!first || first.id === id) return null;
  const [open] = readablePosts([first], thread.board.audience, thread.audience, viewer);
  return "withheld" in open ? null : open.comment.trim().slice(0, LONG) || null;
}

/** What they said in reply, or about a team's news, under their own name. */
export async function commentsBy(ask: Ask): Promise<CommentPage> {
  const { page, next } = await signed(ask, "comment");
  return {
    items: page.map(({ post, first }) => ({
      id: post.id,
      comment: post.comment,
      imageHash: post.imageHash,
      createdAt: post.createdAt.toISOString(),
      threadId: post.threadId,
      board: post.thread.board.name,
      title: titleOf(post, first, ask.viewer),
      audienceLabel: labelOf(post.audience) ?? labelOf(post.thread.audience),
    })),
    next,
  };
}

export interface Belongs { name: string; mod: boolean }
const LOOK_AT = 200;

/**
 * The communities on a profile: the ones they look after, then where they lately said something under their own name
 * that everyone can read. Which ones they joined is theirs to know, so it is not looked at here.
 */
export async function communitiesOf(address: string): Promise<Belongs[]> {
  const [posts, runs] = await Promise.all([
    prisma.post.findMany({ where: signedBy(address), orderBy: { createdAt: "desc" }, take: LOOK_AT, select: placed }),
    prisma.boardMember.findMany({ where: { address: address.toLowerCase(), mod: true }, select: { board: true } }),
  ]);
  const mods = new Set(runs.map((r) => r.board));
  const talks = posts.filter((p) => mayRead(p, EVERYONE)).map((p) => p.thread.board.name);
  return Array.from(new Set([...Array.from(mods), ...talks]))
    .filter((name) => FORUM_BOARDS.some((b) => b.name === name))
    .map((name) => ({ name, mod: mods.has(name) }));
}

/** Live events they put on: coming, on now or over lately. The post that opened each one has to stand under their name. */
export async function eventsBy(address: string): Promise<EventView[]> {
  const events = await prisma.liveEvent.findMany({
    where: { createdBy: { equals: address, mode: "insensitive" }, cancelled: false, endsAt: { gte: new Date(Date.now() - EVENT_KEPT) } },
    orderBy: { startsAt: "asc" },
  });
  if (!events.length) return [];
  const opened = await prisma.post.findMany({ where: { ...signedBy(address), isOp: true, threadId: { in: events.map((e) => e.threadId) } }, select: placed });
  const theirs = new Set(opened.filter((p) => mayRead(p, EVERYONE)).map((p) => p.threadId));
  return events.filter((e) => theirs.has(e.threadId)).map(eventView);
}
