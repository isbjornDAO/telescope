import type { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Viewer } from "@/lib/world/audience";
import { canReadThread, readablePosts } from "@/lib/world/forum-access";
import { WorldError } from "@/lib/world/errors";
import { viewerFromRequest } from "@/lib/world/viewer";

export const isId = (id: string) => /^[0-9a-f]{24}$/i.test(id);

type PostInPlace = Prisma.PostGetPayload<{ include: { thread: { include: { board: true } } } }>;

/** Board, then thread, then post: all three have to let the reader in. */
export function canRead(post: PostInPlace, viewer: Viewer): boolean {
  const { thread } = post;
  const [seen] = readablePosts([post], thread.board.audience, thread.audience, viewer);
  return canReadThread(thread, thread.board.audience, viewer).allowed && !("withheld" in seen);
}

/** Reacting and flagging start here: you can only act on what you can read, and a post you can't read is "not here". */
export async function requireReadablePost(req: NextRequest, id: string) {
  const post = isId(id) ? await prisma.post.findUnique({ where: { id }, include: { thread: { include: { board: true } } } }) : null;
  if (!post || !canRead(post, await viewerFromRequest(req))) throw new WorldError("That post is not here.", 404);
  return post;
}
