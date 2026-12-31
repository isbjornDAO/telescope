import { NextRequest } from "next/server";
import { z } from "zod";
import { LinkBody, linkPost, unlinkPost } from "@/lib/forum/linked";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requirePlatformAdmin } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Bring a post a team or one of its people made elsewhere into Stories. Admins only. */
export const POST = handle(async (req: NextRequest) => {
  const admin = await requirePlatformAdmin(req);
  return ok({ key: await linkPost(admin.address, await parseBody(req, LinkBody)) }, { status: 201, ...noStore });
});

export const DELETE = handle(async (req: NextRequest) => {
  await requirePlatformAdmin(req);
  await unlinkPost((await parseBody(req, z.object({ key: z.string() }))).key);
  return ok({ removed: true }, noStore);
});
