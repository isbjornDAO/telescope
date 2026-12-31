import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { subjectOf } from "@/lib/forum/linked";
import { isEmoji, MAX_EACH, reactionsOn, reactorKey } from "@/lib/forum/reactions";
import { requireReadablePost } from "@/lib/forum/readable";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { pace } from "@/lib/world/pace";
import { requireWorldUser, WorldError } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const Body = z.object({ target: z.string().max(200), emoji: z.string().refine(isEmoji, "Pick one emoji."), on: z.boolean() });

/** Leave or take back an emoji, on a post or on something a team did. Answers with the new totals. */
export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  const { target, emoji, on } = await parseBody(req, Body);
  if (!(await subjectOf(target))) await requireReadablePost(req, target);
  const who = reactorKey(target, user.address);
  if (on) {
    await pace(user, "reactions");
    if ((await prisma.reaction.count({ where: { target, who, NOT: { emoji } } })) >= MAX_EACH)
      throw new WorldError(`${MAX_EACH} emoji each is the most.`, 409);
    const key = { target, emoji, who };
    await prisma.reaction.upsert({ where: { target_emoji_who: key }, create: key, update: {} });
  } else {
    await prisma.reaction.deleteMany({ where: { target, emoji, who } });
  }
  return ok({ reactions: (await reactionsOn([target], user.address)).get(target) ?? [] }, noStore);
});
