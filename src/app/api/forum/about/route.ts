import { NextRequest } from "next/server";
import { findSubject, subjectTime } from "@/lib/forum/about";
import { exampleNews, orExamples } from "@/lib/forum/examples";
import { subjectOf } from "@/lib/forum/linked";
import { confirmedTeams, updateView } from "@/lib/forum/official";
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
  const key = req.nextUrl.searchParams.get("about");
  const gone = () => new WorldError("This is not here any more.", 404);
  const talk = async (): Promise<AboutView> => {
    const subject = await subjectOf(key);
    if (!subject) throw gone();
    const viewer = await viewerFromRequest(req);
    const started = await threadAbout(subject.key);
    if (started) {
      const { thread, posts } = await wholeThread(started.id, viewer);
      return { item: thread, posts };
    }
    const [reactions, confirmed] = await Promise.all([reactionsOn([subject.key], viewer.address), confirmedTeams()]);
    return { item: updateView(subject, subjectTime(subject), reactions.get(subject.key) ?? [], viewer, confirmed), posts: [] };
  };
  const quiet = (): AboutView => {
    const subject = findSubject(key);
    if (!subject) throw gone();
    return { item: exampleNews(subject), posts: [] };
  };
  return ok(await orExamples(talk, quiet), noStore);
});
