import { readVitals } from "@/lib/vitals-live";
import { handle, ok } from "@/lib/world/api";

// Asked while somebody looks, never while the site is built.
export const dynamic = "force-dynamic";

/** How the planet is doing now. The same for everyone. */
export const GET = handle(async () => ok({ list: await readVitals() }, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } }));
