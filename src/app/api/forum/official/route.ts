import { orExamples } from "@/lib/forum/examples";
import { confirmedTeams } from "@/lib/forum/official";
import { handle, ok } from "@/lib/world/api";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** The organisations that may carry the organisation tick. The same for everyone, so it can be kept for a few minutes. */
export const GET = handle(async () =>
  ok({ teams: Array.from(await orExamples(confirmedTeams, () => new Set<string>())) }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } })
);
