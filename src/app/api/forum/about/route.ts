import { NextRequest } from "next/server";
import { subjectTime } from "@/lib/forum/about";
import { linkOf, subjectOf } from "@/lib/forum/linked";
import { reactionsOn } from "@/lib/forum/reactions";
import { threadAbout, wholeThread } from "@/lib/forum/stream";
import type { AboutView } from "@/lib/forum/types";
import { handle, noStore, ok } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** What people have said about one piece of news, trip or story. */
export const GET = handle(async (req: NextRequest) => {
  const subject = await subjectOf(req.nextUrl.searchParams.get("about"));
  if (!subject) throw new WorldError("This is not here any more.", 404);
  const viewer = await viewerFromRequest(req);
  const started = await threadAbout(subject.key);
  if (started) {
    const { thread, posts } = await wholeThread(started.id, viewer);
    return ok<AboutView>({ item: thread, posts }, noStore);
  }
  const reactions = (await reactionsOn([subject.key], viewer.address)).get(subject.key) ?? [];
  return ok<AboutView>({ item: { type: "update", key: subject.key, at: new Date(subjectTime(subject)).toISOString(), reactions, linked: linkOf(subject) }, posts: [] }, noStore);
});
