import { talkPerTeam } from "@/lib/forum/busy";
import { handle, ok } from "@/lib/world/api";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** How much people talked about each team lately. The same for everyone, so it can be kept for a few minutes. */
export const GET = handle(async () => ok({ teams: await talkPerTeam() }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }));
