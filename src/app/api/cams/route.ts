import { CAMS } from "@/lib/cams";
import { factsOf } from "@/lib/forum/videos";
import { handle, ok } from "@/lib/world/api";

// Asked for when somebody looks, never while the site is built.
export const dynamic = "force-dynamic";

/** The live channels whose video has been taken down or made private since it was put on the list, so the guide can leave them out. */
export const GET = handle(async () => {
  const gone = await Promise.all(CAMS.map(async (cam) => (cam.youtube && (await factsOf(`https://www.youtube.com/watch?v=${cam.youtube}`)).gone ? [cam.id] : [])));
  return ok({ gone: gone.flat() }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
});
