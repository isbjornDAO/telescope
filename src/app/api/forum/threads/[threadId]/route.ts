import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isId, requireReadablePost } from "@/lib/forum/readable";
import { assertLooksAfter, looksAfter } from "@/lib/forum/communities";
import { examplesAllowed, exampleThread, hasPosts, orExamples } from "@/lib/forum/examples";
import { wholeThread } from "@/lib/forum/stream";
import { addReply, Say } from "@/lib/forum/write";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { audienceFromBody, canReadThread } from "@/lib/world/forum-access";
import { requireWorldUser, WorldError } from "@/lib/world/session";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

interface Where { params: { threadId: string } }
const gone = () => new WorldError("This conversation is not here.", 404);

export const GET = handle(async (req: NextRequest, { params }: Where) => {
  if (!isId(params.threadId)) {
    const example = examplesAllowed() && exampleThread(params.threadId);
    if (example && !(await orExamples(hasPosts, () => false))) return ok(example, noStore);
    throw gone();
  }
  return ok(await wholeThread(params.threadId, await viewerFromRequest(req)), noStore);
});

export const POST = handle(async (req: NextRequest, { params }: Where) => {
  const actor = await requireWorldUser(req);
  const body = await req.json().catch(() => null);
  const say = { ...Say.parse(body), audience: audienceFromBody(body) };
  const thread = isId(params.threadId)
    ? await prisma.thread.findUnique({ where: { id: params.threadId }, include: { board: { select: { name: true, audience: true } } } })
    : null;
  // Nobody writes into a conversation they may not read. Checked against the session, never the body.
  if (!thread || !canReadThread(thread, thread.board.audience, await viewerFromRequest(req)).allowed) throw gone();
  // The same for the post they are answering.
  if (say.replyTo) await requireReadablePost(req, say.replyTo);
  return ok(await addReply(actor, thread, say), noStore);
});

/** For its mods: keep a conversation at the top of the community, or let it go. They must be able to read it. */
export const PATCH = handle(async (req: NextRequest, { params }: Where) => {
  const boards = await looksAfter(await requireWorldUser(req));
  const { pinned } = await parseBody(req, z.object({ pinned: z.boolean() }));
  const thread = isId(params.threadId) ? await prisma.thread.findUnique({ where: { id: params.threadId }, include: { board: { select: { name: true, audience: true } } } }) : null;
  if (!thread || !canReadThread(thread, thread.board.audience, await viewerFromRequest(req)).allowed) throw gone();
  assertLooksAfter(boards, thread.board.name);
  await prisma.thread.update({ where: { id: thread.id }, data: { pinnedAt: pinned ? new Date() : null } });
  return ok({ pinned }, noStore);
});
