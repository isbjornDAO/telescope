import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertLooksAfter, looksAfter } from "@/lib/forum/communities";
import { flaggerKey } from "@/lib/forum/reactions";
import { canRead, requireReadablePost } from "@/lib/forum/readable";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { pace } from "@/lib/world/pace";
import { requireWorldUser } from "@/lib/world/session";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const id = z.string().regex(/^[0-9a-f]{24}$/i);
const Flag = z.object({ postId: id });
const Verdict = z.object({ postId: id, keep: z.boolean() });

/** Ask the moderators to look at a post. Once each. */
export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  const { id } = await requireReadablePost(req, (await parseBody(req, Flag)).postId);
  await pace(user, "flags");
  const key = { postId: id, who: flaggerKey(id, user.address) };
  await prisma.postFlag.upsert({ where: { postId_who: key }, create: key, update: {} });
  return ok({ flagged: true }, noStore);
});

/**
 * For moderators: what is waiting, most flagged first. Never who flagged it, or who wrote it.
 * Being a moderator opens no doors: a post they may not read shows up as closed, for one who may.
 */
export const GET = handle(async (req: NextRequest) => {
  const boards = await looksAfter(await requireWorldUser(req));
  const flags = await prisma.postFlag.findMany({ where: { settled: false }, select: { postId: true } });
  const times = new Map<string, number>();
  for (const f of flags) times.set(f.postId, (times.get(f.postId) ?? 0) + 1);
  const [viewer, posts] = await Promise.all([
    viewerFromRequest(req),
    prisma.post.findMany({ where: { id: { in: Array.from(times.keys()) } }, include: { thread: { include: { board: true } } } }),
  ]);
  const waiting = posts
    .filter((p) => !p.removed && (!boards || boards.includes(p.thread.board.name)))
    .map((p) => {
      const count = { id: p.id, flags: times.get(p.id) ?? 0 };
      if (!canRead(p, viewer)) return { ...count, closed: true as const };
      return { ...count, threadId: p.threadId, comment: p.comment, imageHash: p.imageHash, createdAt: p.createdAt };
    })
    .sort((x, y) => y.flags - x.flags);
  return ok({ waiting }, noStore);
});

/** For moderators: leave it up, or take it down. The words are kept, so a wrong call can be undone. */
export const PATCH = handle(async (req: NextRequest) => {
  const boards = await looksAfter(await requireWorldUser(req));
  const { postId, keep } = await parseBody(req, Verdict);
  const { id, threadId } = await requireReadablePost(req, postId);
  const thread = await prisma.thread.findUniqueOrThrow({ where: { id: threadId }, include: { board: { select: { name: true } } } });
  assertLooksAfter(boards, thread.board.name);
  if (!keep) await prisma.post.update({ where: { id }, data: { removed: "moderator" } });
  await prisma.postFlag.updateMany({ where: { postId: id }, data: { settled: true } });
  return ok({ done: true }, noStore);
});
