import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifiedAs } from "@/lib/forum/authors";
import { findStory } from "@/lib/stories";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requireNode } from "@/lib/world/queries";
import { requirePlatformAdmin } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const Verify = z.object({
  target: z.string().trim().min(1),
  /** Null takes the mark away. */
  team: z.string().refine((id) => !!findStory(id), "That team is not here.").nullable(),
  role: z.string().trim().max(60).nullish(),
});

/** Mark somebody as a checked member of a team, after they have shown it. Admins only. */
export const POST = handle(async (req: NextRequest) => {
  await requirePlatformAdmin(req);
  const { target, team, role } = await parseBody(req, Verify);
  const user = await requireNode(target);
  const saved = await prisma.user.update({ where: { id: user.id }, data: { verifiedTeam: team, verifiedRole: team ? role || null : null } });
  return ok({ verified: verifiedAs(saved) }, noStore);
});
