import { NextRequest } from "next/server";
import { findStory } from "@/lib/stories";
import { streamPage } from "@/lib/forum/stream";
import { handle, noStore, ok } from "@/lib/world/api";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** One page of the stream. `before` is the `next` of the page above it. */
export const GET = handle(async (req: NextRequest) => {
  const ask = req.nextUrl.searchParams;
  const before = new Date(ask.get("before") ?? "");
  const team = findStory(ask.get("team") ?? "")?.id;
  const page = await streamPage({
    viewer: await viewerFromRequest(req),
    board: ask.get("board"),
    team,
    before: Number.isNaN(before.getTime()) ? null : before,
  });
  return ok(page, noStore);
});
