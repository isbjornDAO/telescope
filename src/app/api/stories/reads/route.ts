import { ARTICLES } from "@/lib/reads";
import { readReads } from "@/lib/reads-live";
import { handle, ok } from "@/lib/world/api";

// Asked while somebody looks, never while the site is built.
export const dynamic = "force-dynamic";

/** What the world is reading about, by story. The same for everyone. Half an answer is kept for a minute only, so the next visitor asks for the rest. */
export const GET = handle(async () => {
  const reads = await readReads();
  const whole = Object.keys(reads).length === Object.keys(ARTICLES).length;
  return ok({ reads }, { headers: { "Cache-Control": whole ? "public, s-maxage=3600, stale-while-revalidate=43200" : "public, s-maxage=60" } });
});
