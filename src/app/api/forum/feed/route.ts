import { NextRequest } from "next/server";
import { isPerson } from "@/lib/follow-id";
import { findStory } from "@/lib/stories";
import { busyPage } from "@/lib/forum/busy";
import { examplePage, examplesAllowed, hasPosts, orExamples, withExamples } from "@/lib/forum/examples";
import { postsBy } from "@/lib/forum/person";
import { streamPage } from "@/lib/forum/stream";
import { topFirst } from "@/lib/forum/top";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { handle, noStore, ok } from "@/lib/world/api";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const MANY = 40;
/** How much of the stream the top is picked from. */
const TOP = 20;
const PLACES = ["news", "people", "experts", "official"] as const;
const KINDS = ["build", "compete"] as const;

/**
 * One page of the stream. `before` is the `next` of the page above it. `place` is news, people or experts.
 * `view=official` is what organisations and verified people put out. `view=building` is posts tied to a project.
 * `sort=top` puts the liveliest of the first page first. `sort=busy` is what people talked about these two weeks.
 * `kind` is build or compete.
 * `examples` in the answer means some of it is made up, for an empty preview: see lib/forum/examples.ts.
 * `teams` is a list of team ids: the ones a visitor follows. `people` adds who they follow, and `boards` the communities
 * they joined. All three are read, used and forgotten.
 * `by` is one person's address: what they posted under their own name. It stands alone, so the rest is not looked at.
 */
export const GET = handle(async (req: NextRequest) => {
  const ask = req.nextUrl.searchParams;
  const before = new Date(ask.get("before") ?? "");
  const asked = ask.get("team") ?? ask.get("teams");
  const view = ask.get("view");
  const filter = {
    board: ask.get("board"),
    teams: asked === null ? null : asked.split(",").slice(0, MANY).filter((id) => findStory(id)),
    boards: (ask.get("boards")?.split(",") ?? []).filter((name) => FORUM_BOARDS.some((b) => b.name === name)),
    authors: (ask.get("people")?.split(",") ?? []).filter(isPerson).slice(0, MANY),
    place: view === "official" ? view : PLACES.find((p) => p === ask.get("place")),
    building: view === "building",
    kind: KINDS.find((k) => k === ask.get("kind")),
    before: Number.isNaN(before.getTime()) ? null : before,
  };
  const sort = ask.get("sort");
  const top = sort === "top" && !filter.before;
  const by = ask.get("by");
  const page = await orExamples(
    async () => {
      const viewer = await viewerFromRequest(req);
      if (by !== null) return postsBy({ by, viewer, before: filter.before });
      const real = await (sort === "busy" ? busyPage({ ...filter, viewer }) : streamPage({ ...filter, viewer, ...(top && { limit: TOP }) }));
      return examplesAllowed() && !(await hasPosts()) ? withExamples(real, filter) : real;
    },
    () => (by === null ? examplePage(filter) : { items: [], next: null })
  );
  return ok(top ? { ...page, items: topFirst(page.items) } : page, noStore);
});
