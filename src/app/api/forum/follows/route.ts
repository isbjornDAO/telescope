import { NextRequest } from "next/server";
import { z } from "zod";
import { follow, followedBy, followersOf } from "@/lib/forum/follows";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { getWorldSession, requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const Follow = z.object({ ids: z.array(z.string().max(60)).min(1).max(200), on: z.boolean() });

/** `of` asks how many follow one person or organisation. Without it: what you follow yourself, which nobody else is told. */
export const GET = handle(async (req: NextRequest) => {
  const of = req.nextUrl.searchParams.get("of");
  if (of !== null) return ok({ followers: await followersOf(of) }, noStore);
  const me = getWorldSession(req);
  return ok({ following: me ? await followedBy(me.address) : [] }, noStore);
});

/** Follow or stop. Takes a list, for what somebody picked before they signed in. */
export const POST = handle(async (req: NextRequest) => {
  const { address } = await requireWorldUser(req);
  const { ids, on } = await parseBody(req, Follow);
  await follow(address, ids, on);
  return ok({ following: await followedBy(address) }, noStore);
});
