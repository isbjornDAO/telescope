import { NextRequest } from "next/server";
import { subjectOf } from "@/lib/forum/linked";
import { commentOn, Say, startThread } from "@/lib/forum/write";
import { handle, noStore, ok } from "@/lib/world/api";
import { audienceFromBody } from "@/lib/world/forum-access";
import { requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Start a conversation on a board. `about` ties it to a team, or to something a team published. */
export const POST = handle(async (req: NextRequest, { params }: { params: { boardName: string } }) => {
  const actor = await requireWorldUser(req);
  const body = await req.json().catch(() => null);
  const say = { ...Say.parse(body), audience: audienceFromBody(body) };
  const about = await subjectOf(body.about);
  if (about?.kind !== "org" && about) return ok(await commentOn(actor, about, say), noStore);
  return ok(await startThread(actor, params.boardName, say, about), noStore);
});
