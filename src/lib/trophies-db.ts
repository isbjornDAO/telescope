import { prisma } from "@/lib/prisma";
import { openPosts } from "@/lib/forum/person";
import { isHere } from "@/lib/badge-claims";
import { TROPHIES, trophiesOf, type Tally, type Trophy, type TrophyId } from "@/lib/trophies";

interface Who { id: string; address: string }
const KEEP = 10 * 60_000;
let kept: { until: number; everyone: Promise<{ tally: Tally; members: number }> } | null = null;

const perPerson = (owners: string[]) => {
  const counts = new Map<string, number>();
  for (const who of owners) counts.set(who, (counts.get(who) ?? 0) + 1);
  return Array.from(counts.values());
};

/** The same counting for one person and for everyone, so a share always compares like with like. */
async function tally(who?: Who): Promise<Tally> {
  const userId = who?.id;
  const createdBy = who && { equals: who.address, mode: "insensitive" as const };
  const [entries, projects, proofs, posts, events, badges] = await Promise.all([
    prisma.impactEntry.findMany({ where: { check: "in", ownerId: userId }, select: { ownerId: true } }),
    prisma.builderProject.findMany({ where: { ownerId: userId }, select: { ownerId: true } }),
    prisma.proof.findMany({ where: { verified: true, userId }, select: { userId: true } }),
    openPosts(who?.address),
    prisma.liveEvent.findMany({ where: { cancelled: false, endsAt: { lt: new Date() }, createdBy }, select: { createdBy: true, threadId: true } }),
    prisma.userBadge.findMany({ where: { userId }, select: { userId: true, badge: { select: { name: true } } } }),
  ]);
  const lower = (s: string) => s.toLowerCase();
  // One long argument counts once: it is about joining in, not about the number of posts.
  const talks = new Set(posts.map((p) => `${lower(p.walletAddress)} ${p.thread.id}`));
  return {
    result: perPerson(entries.map((e) => e.ownerId)),
    builder: perPerson(projects.map((p) => p.ownerId)),
    published: perPerson(proofs.map((p) => p.userId)),
    talk: perPerson(Array.from(talks, (t) => t.split(" ")[0])),
    // As on the profile: an event counts while the post that opened it stands under their name.
    host: perPerson(events.map((e) => (talks.has(`${lower(e.createdBy)} ${e.threadId}`) ? lower(e.createdBy) : "")).filter(Boolean)),
    regular: perPerson(badges.filter((b) => isHere(b.badge.name)).map((b) => b.userId)),
  };
}

function everyone() {
  if (!kept || kept.until < Date.now()) {
    const asked = Promise.all([tally(), prisma.user.count()]).then(([all, members]) => ({ tally: all, members }));
    kept = { until: Date.now() + KEEP, everyone: asked };
    asked.catch(() => (kept = null));
  }
  return kept.everyone;
}

export async function trophiesFor(who: Who): Promise<Trophy[]> {
  const [own, all] = await Promise.all([
    tally(who),
    // How rare something is can wait. The trophies themselves should still show.
    everyone().catch((error) => (console.error("Trophy shares not counted", error), null)),
  ]);
  const mine = Object.fromEntries(TROPHIES.map(({ id }) => [id, own[id][0] ?? 0])) as Record<TrophyId, number>;
  return trophiesOf(mine, all?.tally ?? null, all?.members ?? 0);
}
