import { NextRequest } from "next/server";
import { listVideos } from "@/lib/forum/videos";
import { handle, noStore, ok } from "@/lib/world/api";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Climate videos for the calendar. Not the same for everyone: some posts are only for some people. */
export const GET = handle(async (req: NextRequest) => ok({ videos: await listVideos(await viewerFromRequest(req)) }, noStore));
