import { NextRequest } from "next/server";
import { findStory } from "@/lib/stories";
import { busyPage } from "@/lib/forum/busy";
import { examplePage, examplesAllowed, hasPosts, orExamples, withExamples } from "@/lib/forum/examples";
import { postsBy } from "@/lib/forum/person";
import { streamPage } from "@/lib/forum/stream";
import { handle, noStore, ok } from "@/lib/world/api";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const MANY = 40;
const PLACES = ["news", "people", "experts", "official"] as const;
const KINDS = ["build", "compete"] as const;

/**
 * One page of the stream. `before` is the `next` of the page above it. `place` is news, people or experts.
 * `view=official` is what organisations and verified people put out. `view=building` is posts tied to a project.
 * `sort=busy` puts what people talked about lately first. `kind` is build or compete.
 * `examples` in the answer means some of it is made up, for an empty preview: see lib/forum/examples.ts.
 * `teams` is a list of team ids: the ones a visitor follows. It is read, used and forgotten.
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
    place: view === "official" ? view : PLACES.find((p) => p === ask.get("place")),
    building: view === "building",
    kind: KINDS.find((k) => k === ask.get("kind")),
    before: Number.isNaN(before.getTime()) ? null : before,
  };
  const busy = ask.get("sort") === "busy";
  const by = ask.get("by");
  const page = await orExamples(
    async () => {
      const viewer = await viewerFromRequest(req);
      if (by !== null) return postsBy({ by, viewer, before: filter.before });
      const real = await (busy ? busyPage({ ...filter, viewer }) : streamPage({ ...filter, viewer }));
      return examplesAllowed() && !(await hasPosts()) ? withExamples(real, filter) : real;
    },
    () => (by === null ? examplePage(filter) : { items: [], next: null })
  );
  return ok(page, noStore);
});
