import { NextRequest } from "next/server";
import { findStory } from "@/lib/stories";
import { busyPage } from "@/lib/forum/busy";
import { streamPage } from "@/lib/forum/stream";
import { handle, noStore, ok } from "@/lib/world/api";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const MANY = 40;
const PLACES = ["news", "people", "experts"] as const;
const KINDS = ["build", "compete"] as const;

/**
 * One page of the stream. `before` is the `next` of the page above it. `place` is news, people or experts.
 * `sort=busy` puts what people talked about lately first. `kind` is build or compete.
 * `teams` is a list of team ids: the ones a visitor follows. It is read, used and forgotten.
 */
export const GET = handle(async (req: NextRequest) => {
  const ask = req.nextUrl.searchParams;
  const before = new Date(ask.get("before") ?? "");
  const viewer = await viewerFromRequest(req);
  const asked = ask.get("team") ?? ask.get("teams");
  const filter = {
    viewer,
    board: ask.get("board"),
    teams: asked === null ? null : asked.split(",").slice(0, MANY).filter((id) => findStory(id)),
    place: PLACES.find((p) => p === ask.get("place")),
  };
  if (ask.get("sort") === "busy") return ok(await busyPage(filter), noStore);
  const page = await streamPage({
    ...filter,
    kind: KINDS.find((k) => k === ask.get("kind")),
    before: Number.isNaN(before.getTime()) ? null : before,
  });
  return ok(page, noStore);
});
