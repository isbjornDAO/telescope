import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle, ok, parseBody, noStore } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";
import { isStartingName } from "@/lib/world/new-user";
import { requireWorldUser } from "@/lib/world/session";
import { Socials } from "@/lib/socials";
import { HANDLE_RE, privateProfile, publicProfile } from "@/lib/world/queries";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  const [pub, priv] = await Promise.all([publicProfile(user, { owner: true }), privateProfile(user)]);
  return ok({ ...pub, ...priv }, noStore);
});

const patchSchema = z.object({
  handle: z.string().regex(HANDLE_RE, "A name has 3 to 24 letters, numbers or _.").optional(),
  bio: z.string().max(280).nullable().optional(),
  regionSlug: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(15).optional(),
  socials: Socials.optional(),
});

export const PATCH = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  const body = await parseBody(req, patchSchema);
  const data: { handle?: string; bio?: string | null; regionId?: string | null; tags?: string[]; socials?: Socials } = {};

  if (body.handle !== undefined && body.handle !== user.handle) {
    const taken = await prisma.user.findUnique({ where: { handle: body.handle } });
    if (taken) throw new WorldError("That name is taken. Choose another.", 409);
    data.handle = body.handle;
  }
  if (body.bio !== undefined) data.bio = body.bio;
  if (body.tags !== undefined) data.tags = body.tags;
  if (body.socials !== undefined) data.socials = body.socials;
  if (body.regionSlug !== undefined) {
    if (body.regionSlug === null) data.regionId = null;
    else {
      const region = await prisma.region.findUnique({ where: { slug: body.regionSlug } });
      if (!region) throw new WorldError("No such region.", 404);
      data.regionId = region.id;
    }
  }
  const updated = await prisma.user.update({ where: { id: user.id }, data });
  return ok({ handle: updated.handle, named: !isStartingName(updated.handle), bio: updated.bio, regionId: updated.regionId, tags: updated.tags });
});
