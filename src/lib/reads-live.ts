import { unstable_cache } from "next/cache";
import { ARTICLES, readsFrom, type Reads } from "./reads";

const DAY = 86_400_000;
const HALF_A_DAY = 43_200;
/** Nobody waits longer than this for somebody else's numbers. */
const PATIENCE = 4000;
/** Wikipedia turns away more than about ten in one go, so they go in small groups with a breath between. */
const TOGETHER = 6;
const BREATH = 1100;
const breathe = () => new Promise((r) => setTimeout(r, BREATH));

const stamp = (at: number) => new Date(at).toISOString().slice(0, 10).replace(/-/g, "");

/** People only, no machines. The last day is often not counted yet, so it looks back a little further and takes the newest two weeks. */
async function readsOf(article: string): Promise<Reads> {
  const now = Date.now();
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(article.replace(/ /g, "_"))}/daily/${stamp(now - 17 * DAY)}/${stamp(now - DAY)}`;
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(PATIENCE), headers: { "User-Agent": "climate-stories/1.0", Accept: "application/json" } });
  if (!res.ok) throw new Error(`Wikipedia answered ${res.status}`);
  return readsFrom(await res.json());
}

/** By story. One that does not answer is left out, and a miss is never kept: the next visit asks for it again. */
export async function readReads(): Promise<Record<string, Reads>> {
  const all = Object.entries(ARTICLES);
  const found: Record<string, Reads> = {};
  for (let i = 0, asked = false; i < all.length; i += TOGETHER) {
    if (asked) await breathe();
    asked = false;
    await Promise.all(
      all.slice(i, i + TOGETHER).map(async ([id, article]) => {
        try {
          found[id] = await unstable_cache(() => ((asked = true), readsOf(article)), ["reads", article], { revalidate: HALF_A_DAY })();
        } catch (e) {
          console.warn(`Wikipedia reads: “${article}” did not answer.`, e instanceof Error ? e.message : e);
        }
      })
    );
  }
  return found;
}
