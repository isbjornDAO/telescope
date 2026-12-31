import { orExamples } from "@/lib/forum/examples";
import { confirmedTeams } from "@/lib/forum/official";
import { agreedTeams } from "@/lib/partner-list";
import { OURS } from "@/lib/partners";
import { handle, ok } from "@/lib/world/api";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/**
 * `teams` may carry the organisation tick, `agreed` said yes to being public here. Only ids, and the same for everyone,
 * so it can be kept for a minute. No longer, because an organisation that is switched off should be gone soon.
 */
export const GET = handle(async () => {
  const [teams, agreed] = await orExamples(() => Promise.all([confirmedTeams(), agreedTeams()]), () => [new Set<string>(), OURS]);
  return ok({ teams: Array.from(teams), agreed }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30" } });
});
