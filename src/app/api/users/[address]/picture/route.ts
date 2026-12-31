import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { discordAvatar } from "@/lib/forum/authors";
import { handle } from "@/lib/world/api";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const ADDRESS = /^0x[0-9a-f]{40}$/i;
const TYPES = ["image/png", "image/gif", "image/jpeg", "image/webp"];
const none = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/** Somebody's Discord picture, without saying which Discord account it belongs to: see pictureOf. */
export const GET = handle(async (_req: NextRequest, { params }: { params: { address: string } }) => {
  if (!ADDRESS.test(params.address)) return none();
  const user = await prisma.user.findFirst({
    where: { address: { equals: params.address, mode: "insensitive" } },
    select: { discordId: true },
  });
  const url = user?.discordId ? await discordAvatar(user.discordId) : null;
  const picture = url ? await fetch(url, { signal: AbortSignal.timeout(5000) }).catch(() => null) : null;
  const type = picture?.headers.get("content-type") ?? "";
  if (!picture?.ok || !TYPES.includes(type)) return none();
  return new Response(picture.body, {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=900, s-maxage=900", "X-Content-Type-Options": "nosniff" },
  });
});
