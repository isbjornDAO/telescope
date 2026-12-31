import { NextRequest } from "next/server";
import { stillOf } from "@/lib/forum/videos";
import { handle } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";

export const dynamic = "force-dynamic";

const MOST = 2_000_000;

/** A video's still picture, passed on, so nobody's browser asks YouTube or Vimeo for anything before they press play. */
export const GET = handle(async (_req: NextRequest, { params }: { params: { site: string; id: string } }) => {
  const from = await stillOf(params.site, params.id);
  const res = from ? await fetch(from, { signal: AbortSignal.timeout(4000), redirect: "error" }).catch(() => null) : null;
  const type = res?.headers.get("content-type") ?? "";
  if (!res?.ok || !/^image\/(jpeg|webp|png|avif)$/.test(type)) throw new WorldError("No picture.", 404);
  const picture = await res.arrayBuffer();
  if (picture.byteLength > MOST) throw new WorldError("No picture.", 404);
  return new Response(picture, {
    headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800" },
  });
});
