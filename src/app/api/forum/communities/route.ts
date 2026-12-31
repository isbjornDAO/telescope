import { NextRequest } from "next/server";
import { z } from "zod";
import { communities, join, setMod } from "@/lib/forum/communities";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requirePlatformAdmin, requireWorldUser, sessionUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const Join = z.object({ board: z.string(), on: z.boolean(), ask: z.boolean().optional() });
const Mod = z.object({ board: z.string(), address: z.string().regex(/^0x[0-9a-f]{40}$/i), mod: z.boolean() });

export const GET = handle(async (req: NextRequest) => ok({ communities: await communities(await sessionUser(req)) }, noStore));

/** Join or leave. `ask` also asks to help run it. */
export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  const { board, on, ask } = await parseBody(req, Join);
  await join(user, board, on, ask);
  return ok({ joined: on }, noStore);
});

/** Admins choose the mods. */
export const PATCH = handle(async (req: NextRequest) => {
  await requirePlatformAdmin(req);
  const { board, address, mod } = await parseBody(req, Mod);
  await setMod(board, address, mod);
  return ok({ mod }, noStore);
});
