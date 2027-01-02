import { NextRequest } from "next/server";
import { findCam, stillsOf } from "@/lib/cams";
import { handle } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";

// Asked for when somebody looks, never while the site is built.
export const dynamic = "force-dynamic";

const MOST = 4_000_000;
/** A poster changes rarely. The Earth is photographed again every ten minutes. */
const KEEP = { poster: "public, max-age=3600, s-maxage=21600, stale-while-revalidate=604800", earth: "public, max-age=300, s-maxage=600, stale-while-revalidate=3600" };

/** A live channel's picture, passed on, so nobody's browser asks the camera's own site for anything before they press play. */
export const GET = handle(async (req: NextRequest, { params }: { params: { id: string } }) => {
  const cam = findCam(params.id);
  for (const from of cam ? stillsOf(cam, req.nextUrl.searchParams.get("size") === "big") : []) {
    const res = await fetch(from, { signal: AbortSignal.timeout(4000), redirect: "error" }).catch(() => null);
    const type = res?.headers.get("content-type") ?? "";
    if (!res?.ok || !/^image\/(jpeg|webp|png)$/.test(type)) continue;
    const picture = await res.arrayBuffer();
    if (picture.byteLength > MOST) continue;
    return new Response(picture, { headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Cache-Control": cam!.picture ? KEEP.earth : KEEP.poster } });
  }
  throw new WorldError("No picture.", 404);
});
