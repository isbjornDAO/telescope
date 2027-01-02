import { readReads } from "@/lib/reads-live";
import { handle, ok } from "@/lib/world/api";

// Asked while somebody looks, never while the site is built.
export const dynamic = "force-dynamic";

/** What the world is reading about, by story. The same for everyone. Nothing found is not kept, so the next visitor asks again. */
export const GET = handle(async () => {
  const reads = await readReads();
  return ok({ reads }, Object.keys(reads).length ? { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=43200" } } : undefined);
});
