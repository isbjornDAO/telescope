import { listVideos } from "@/lib/forum/videos";
import { handle, ok } from "@/lib/world/api";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Climate videos for the calendar's TV guide. The same for everyone. */
export const GET = handle(async () => ok({ videos: await listVideos() }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300" } }));
