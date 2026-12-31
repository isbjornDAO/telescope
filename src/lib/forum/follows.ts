import { prisma } from "@/lib/prisma";
import { isPerson } from "@/lib/follow-id";
import { publicTeams } from "@/lib/partner-list";
import { hmacHex } from "@/lib/world/crypto";

/** Stored in place of the follower, so the list never says who follows whom. */
const followerKey = (address: string) => hmacHex("follow", address.toLowerCase());

/** How many accounts follow this person or organisation. An organisation that is not public here has no number. */
export async function followersOf(what: string) {
  if (!isPerson(what) && !(await publicTeams()).includes(what)) return 0;
  return prisma.follow.count({ where: { what: sameId(what) } });
}

/** What somebody follows. Only ever told to themselves. */
export async function followedBy(address: string): Promise<string[]> {
  const rows = await prisma.follow.findMany({ where: { who: followerKey(address) }, orderBy: { createdAt: "asc" }, select: { what: true } });
  return rows.map((r) => r.what);
}

/** Letter case never matters in an address. */
const sameId = (id: string) => (isPerson(id) ? id.toLowerCase() : id);

/** Follow or stop. Yourself, somebody who has no page here and an organisation that is not public are passed over. */
export async function follow(address: string, ids: string[], on: boolean) {
  const who = followerKey(address);
  const wanted = Array.from(new Set(ids.map(sameId))).filter((id) => id !== address.toLowerCase());
  if (!on) return void (await prisma.follow.deleteMany({ where: { who, what: { in: wanted } } }));
  const [teams, people] = await Promise.all([
    publicTeams(),
    prisma.user.findMany({ where: { address: { in: wanted.filter(isPerson), mode: "insensitive" } }, select: { address: true } }),
  ]);
  const here = new Set([...teams, ...people.map((p) => p.address.toLowerCase())]);
  await Promise.all(wanted.filter((id) => here.has(id)).map((what) => prisma.follow.upsert({ where: { who_what: { who, what } }, create: { who, what }, update: {} })));
}
