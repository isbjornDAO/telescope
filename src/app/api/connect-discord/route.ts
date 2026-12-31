import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, handle, ok } from "@/lib/world/api";
import { isStartingName, nameFrom } from "@/lib/world/new-user";
import { requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/**
 * Ties the Discord account you are signed in to with the wallet you are signed in with.
 * Both come from the two sessions and nothing in the request names either, so nobody can tie theirs to yours.
 */
export const POST = handle(async (req: NextRequest) => {
  const me = await requireWorldUser(req);
  const discord = (await getServerSession(authOptions))?.discordUser;
  if (!discord?.id) return fail("Sign in with Discord first.");

  const taken = await prisma.user.findFirst({ where: { discordId: discord.id, NOT: { id: me.id } }, select: { id: true } });
  if (taken) return fail("This Discord account is already connected to another wallet.", 409);

  // Someone who has not picked a name yet goes by their Discord one.
  await prisma.user.update({
    where: { id: me.id },
    data: { discordId: discord.id, username: discord.username, handle: isStartingName(me.handle) ? await nameFrom(discord.username) : undefined },
  });
  return ok({ success: true });
});
