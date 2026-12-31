import { prisma } from "@/lib/prisma";
import { openPosts } from "@/lib/forum/person";
import { isHere } from "@/lib/badge-claims";
import { medalFor, MEDALS, TROPHIES, trophiesOf, type Medal, type Tally, type Trophy, type TrophyId } from "@/lib/trophies";

interface Who { id: string; address: string }
type Counts = Record<TrophyId, Map<string, number>>;
type Numbers = Record<TrophyId, number>;
const KEEP = 10 * 60_000;
let kept: { until: number; everyone: Promise<{ tally: Tally; members: number; people: Map<string, Numbers> }> } | null = null;

const perPerson = (owners: string[]) => {
  const counts = new Map<string, number>();
  for (const who of owners) counts.set(who, (counts.get(who) ?? 0) + 1);
  return counts;
};
const lower = (s: string) => s.toLowerCase();
/** Counted by address, lower case. The others are counted by account id. */
const BY_ADDRESS: TrophyId[] = ["talk", "host"];

/** The same counting for one person and for everyone, so a share always compares like with like. */
async function count(who?: Who): Promise<Counts> {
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

const NOTHING = () => Object.fromEntries(TROPHIES.map(({ id }) => [id, 0])) as Numbers;

function everyone() {
  if (!kept || kept.until < Date.now()) {
    const asked = Promise.all([count(), prisma.user.findMany({ select: { id: true, address: true } })]).then(([all, users]) => {
      const people = new Map<string, Numbers>();
      for (const { id } of TROPHIES)
        for (const user of users) {
          const n = all[id].get(BY_ADDRESS.includes(id) ? lower(user.address) : user.id);
          if (n) people.set(lower(user.address), { ...(people.get(lower(user.address)) ?? NOTHING()), [id]: n });
        }
      const tally = Object.fromEntries(TROPHIES.map(({ id }) => [id, Array.from(all[id].values())])) as Tally;
      return { tally, members: users.length, people };
    });
    kept = { until: Date.now() + KEEP, everyone: asked };
    asked.catch(() => (kept = null));
  }
  return kept.everyone;
}

export async function trophiesFor(who: Who): Promise<Trophy[]> {
  const [own, all] = await Promise.all([
    count(who),
    // How rare something is can wait. The trophies themselves should still show.
    everyone().catch((error) => (console.error("Trophy shares not counted", error), null)),
  ]);
  const mine = Object.fromEntries(TROPHIES.map(({ id }) => [id, Array.from(own[id].values())[0] ?? 0])) as Numbers;
  return trophiesOf(mine, all?.tally ?? null, all?.members ?? 0);
}

export interface Medals {
  /** One for each trophy, in the order of TROPHIES. */
  medals: (Medal | null)[];
  best: Medal | null;
  won: number;
}
const NO_MEDALS: Medals = { medals: TROPHIES.map(() => null), best: null, won: 0 };

/**
 * The medals of many people at once, for a face beside a post. It reads the count of everyone that is kept for ten
 * minutes, so it costs nothing per post and a new medal can take that long to show. If the count fails, nobody has one.
 *
 * Only ask for people whose name is on what they wrote. A ring around an anonymous post would say who wrote it.
 */
export async function medalsOf(addresses: string[]): Promise<(address: string) => Medals> {
  const all = addresses.length ? await everyone().catch((error) => (console.error("Medals not counted", error), null)) : null;
  return (address) => {
    const numbers = all?.people.get(lower(address));
    if (!numbers) return NO_MEDALS;
    const medals = TROPHIES.map(({ id }) => medalFor(id, numbers[id]));
    const won = medals.filter(Boolean) as Medal[];
    return { medals, best: MEDALS.findLast((m) => won.includes(m)) ?? null, won: won.length };
  };
}
