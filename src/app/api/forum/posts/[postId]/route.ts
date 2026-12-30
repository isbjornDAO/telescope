import { NextRequest } from "next/server";
import { deletePost } from "@/lib/forum/write";
import { isId } from "@/lib/forum/readable";
import { handle, noStore, ok } from "@/lib/world/api";
import { requireWorldUser, WorldError } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Take back something you said. Only its author can. */
export const DELETE = handle(async (req: NextRequest, { params }: { params: { postId: string } }) => {
  const actor = await requireWorldUser(req);
  if (!isId(params.postId)) throw new WorldError("That post is not here.", 404);
  await deletePost(actor, params.postId);
  return ok({ deleted: true }, noStore);
});
