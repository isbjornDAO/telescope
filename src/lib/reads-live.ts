import { unstable_cache } from "next/cache";
import { ARTICLES, readsFrom, type Reads } from "./reads";

const HALF_A_DAY = 43_200;
/** Nobody waits longer than this for somebody else's numbers. */
const PATIENCE = 4000;
/** Wikipedia may hand over the numbers in parts. */
const PARTS = 4;
/** Two weeks, and a few days for what is not counted yet. */
const DAYS = 20;

type Found = Record<string, Reads>;
/** Some articles did not answer. What did is worth showing, and not worth keeping. */
class Half extends Error {
  constructor(readonly found: Found) {
    super(`Wikipedia reads: ${Object.keys(found).length} of ${Object.keys(ARTICLES).length} articles answered.`);
  }
}

/** All articles in one question, people only and no machines. */
async function ask(): Promise<Found> {
  const found: Found = {};
  let more: Record<string, string> | undefined = {};
  for (let part = 0; more && part < PARTS; part++) {
    const query = new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "pageviews", pvipdays: String(DAYS), titles: Object.values(ARTICLES).join("|"), ...more });
    const res: Response = await fetch(`https://en.wikipedia.org/w/api.php?${query}`, { cache: "no-store", signal: AbortSignal.timeout(PATIENCE), headers: { "User-Agent": "climate-stories/1.0", Accept: "application/json" } }).catch(() => Response.error());
    if (!res.ok) break;
    const answer = await res.json();
    Object.assign(found, readsFrom(answer));
    more = answer.continue;
  }
  if (Object.keys(found).length < Object.keys(ARTICLES).length) throw new Half(found);
  return found;
}

/** By story, kept for half a day once every article has answered. */
export async function readReads(): Promise<Found> {
  try {
    return await unstable_cache(ask, ["reads"], { revalidate: HALF_A_DAY })();
  } catch (e) {
    console.warn(e instanceof Error ? e.message : e);
    return e instanceof Half ? e.found : {};
  }
}
