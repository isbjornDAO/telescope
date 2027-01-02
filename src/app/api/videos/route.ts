import { listVideos } from "@/lib/forum/videos";
import { handle, ok } from "@/lib/world/api";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Climate videos people shared, and Telescope's own picks, for the Events page. The same for everyone. */
export const GET = handle(async () => ok({ videos: await listVideos() }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300" } }));
