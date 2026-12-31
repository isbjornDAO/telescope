import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isUnderNews } from "@/lib/forum/about";
import { flaggerKey, reactorKey } from "@/lib/forum/reactions";
import { PACE } from "@/lib/world/config";
import { WorldError } from "@/lib/world/errors";
import { isPlatformAdmin } from "@/lib/world/session";

interface Account { id?: string; address: string; discordId?: string | null }
type Lately = { gte: Date };

/** Older rows kept an address the way the wallet spelled it. */
const by = (address: string): Prisma.StringFilter => ({ equals: address, mode: "insensitive" });

/**
 * How many rows an account wrote lately. A reaction or a flag never says whose it is: it holds a key made for
 * that one thing. So this account's own key is made again for each, and only those are counted.
 */
const WROTE = {
  posts: async ({ address }, createdAt) => {
    const started = await prisma.thread.findMany({ where: { createdAt, ownerAddress: by(address) }, select: { about: true } });
    return started.filter((t) => !isUnderNews(t.about)).length;
  },
  replies: ({ address }, createdAt) => prisma.post.count({ where: { createdAt, walletAddress: by(address) } }),
  reactions: async ({ address }, createdAt) => {
    const left = await prisma.reaction.findMany({ where: { createdAt }, select: { target: true, who: true } });
    return left.filter((r) => r.who === reactorKey(r.target, address)).length;
  },
  flags: async ({ address }, createdAt) => {
    const sent = await prisma.postFlag.findMany({ where: { createdAt }, select: { postId: true, who: true } });
    return sent.filter((f) => f.who === flaggerKey(f.postId, address)).length;
  },
  notes: ({ address }, createdAt) => prisma.wallMessage.count({ where: { createdAt, authorAddress: by(address) } }),
  uploads: ({ address }, createdAt) => prisma.post.count({ where: { createdAt, walletAddress: by(address), imageHash: { not: null } } }),
  works: async ({ id }, createdAt) => {
    if (!id) return 0;
    const made = await Promise.all([
      prisma.builderProject.count({ where: { createdAt, ownerId: id } }),
      prisma.crew.count({ where: { createdAt, createdById: id } }),
      prisma.entry.count({ where: { createdAt, authorId: id } }),
      prisma.proof.count({ where: { createdAt, userId: id } }),
      prisma.scoutIntent.count({ where: { createdAt, userId: id } }),
    ]);
    return made.reduce((sum, n) => sum + n, 0);
  },
} satisfies Record<keyof typeof PACE, (account: Account, lately: Lately) => Promise<number>>;

/** Call it with the account the session belongs to, before the first write. It says the same thing every time. */
export async function pace(account: Account, doing: keyof typeof PACE) {
  if (isPlatformAdmin(account)) return;
  const { most, minutes } = PACE[doing];
  const wrote = await WROTE[doing](account, { gte: new Date(Date.now() - minutes * 60_000) });
  if (wrote >= most) throw new WorldError("You are going fast. Try again in a few minutes.", 429);
}
