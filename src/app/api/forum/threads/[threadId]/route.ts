import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { isId, requireReadablePost } from "@/lib/forum/readable";
import { wholeThread } from "@/lib/forum/stream";
import { addReply, Say } from "@/lib/forum/write";
import { handle, noStore, ok } from "@/lib/world/api";
import { audienceFromBody, canReadThread } from "@/lib/world/forum-access";
import { requireWorldUser, WorldError } from "@/lib/world/session";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

interface Where { params: { threadId: string } }
const gone = () => new WorldError("This conversation is not here.", 404);

export const GET = handle(async (req: NextRequest, { params }: Where) => {
  if (!isId(params.threadId)) throw gone();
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
