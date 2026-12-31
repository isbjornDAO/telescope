import { NextRequest } from "next/server";
import { z } from "zod";
import { checkCollection, dropCollection } from "@/lib/collections/store";
import { handle, ok, parseBody } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";
import { isPlatformAdmin, requireWorldUser } from "@/lib/world/session";

export const dynamic = "force-dynamic";

interface Where { params: { slug: string } }

/** An admin has looked: everybody sees it, or nobody does. */
export const PATCH = handle(async (req: NextRequest, { params }: Where) => {
  if (!isPlatformAdmin(await requireWorldUser(req))) throw new WorldError("For admins only.", 403);
  const { status, seen } = await parseBody(req, z.object({ status: z.enum(["shown", "refused"]), seen: z.string().regex(/^[0-9a-f]{24}$/) }));
  await checkCollection(params.slug, seen, status);
  return ok({ status });
});

/** Its maker takes it out of the shop, or an admin does. */
export const DELETE = handle(async (req: NextRequest, { params }: Where) => {
  await dropCollection(params.slug, await requireWorldUser(req));
  return ok({ gone: true });
});
