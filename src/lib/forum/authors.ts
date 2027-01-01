import { prisma } from "@/lib/prisma";
import { findStory } from "@/lib/stories";
import { ringOf, type Medals, type Ring } from "@/lib/trophies";

/** What other people may know about whoever wrote a post. */
export interface Author {
  name: string;
  /** Profile address. Null when anonymous. */
  address: string | null;
  avatar: string | null;
  level: number | null;
  /** Set when an admin has checked that this person works with a team. Never on an anonymous post. */
  verified: Verified | null;
  badges: { name: string; icon: string }[];
  /** Their trophy shelf in short, for the ring around their face. Null while it is empty, and on every anonymous post. */
  trophies: Medals | null;
}

export interface Verified { team: string; name: string; role: string | null }

/** A person's checked link to a team, ready to show. */
export function verifiedAs(user: { verifiedTeam?: string | null; verifiedRole?: string | null }): Verified | null {
  const team = findStory(user.verifiedTeam ?? "");
  return team ? { team: team.id, name: team.by, role: user.verifiedRole || null } : null;
}

const NOBODY: Author = { name: "Anonymous", address: null, avatar: null, level: null, verified: null, badges: [], trophies: null };
const BADGES = 3;
const KEEP = 15 * 60_000;
const avatars = new Map<string, { url: string | null; until: number }>();

/**
 * Where a browser gets somebody's picture. Discord's own link has their Discord id in it, which would tie a wallet
 * to an account, so the picture comes through us and only the address is in the link.
 */
export const pictureOf = (user: { address: string; discordId?: string | null }) =>
  user.discordId ? `/api/users/${user.address.toLowerCase()}/picture` : null;

/** The picture somebody has on Discord, or Discord's own default for them. Server only: the link names their account. */
export async function discordAvatar(id: string): Promise<string | null> {
  const kept = avatars.get(id);
  if (kept && kept.until > Date.now()) return kept.url;
  let url: string | null = null;
  try {
    url = `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(id) >> BigInt(22)) % BigInt(6))}.png`;
    const token = process.env.DISCORD_BOT_TOKEN;
    const res = token && (await fetch(`https://discord.com/api/v10/users/${id}`, { headers: { Authorization: `Bot ${token}` } }));
    const hash = res && res.ok ? ((await res.json()) as { avatar?: string | null }).avatar : null;
    if (hash) url = `https://cdn.discordapp.com/avatars/${id}/${hash}.${hash.startsWith("a_") ? "gif" : "png"}`;
  } catch (error) {
    console.error("Discord picture not loaded", error);
  }
  avatars.set(id, { url, until: Date.now() + KEEP });
  return url;
}

interface Written { walletAddress: string | null; anonymous?: boolean | null }

const named = (post: Written): post is { walletAddress: string } => post.anonymous === false && Boolean(post.walletAddress);

/** Reading comes first. If the medals are not counted by then, that answer goes out without rings. */
const WAIT = 1200;

/** The shelves of people who signed what they wrote. Never a reason for the stream to fail or to wait. */
async function shelvesOf(addresses: string[]): Promise<(address: string) => Medals | null> {
  if (!addresses.length) return () => null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((done) => (timer = setTimeout(done, WAIT, null)));
  // Asked for here and not at the top of the file: the count reads the stream, and the stream reads this.
  const counted = import("@/lib/trophies-db").then(({ medalsOf }) => medalsOf(addresses)).catch((error) => (console.error("Medals not loaded", error), null));
  const of = await Promise.race([counted, late]).finally(() => clearTimeout(timer));
  return (address) => {
    const shelf = of?.(address);
    return shelf?.counts.some(Boolean) ? shelf : null;
  };
}

/**
 * The ring for each of these people, for a face that is not beside a post: blue once they are verified, else their
 * best medal. Only ask for people who are named there already.
 */
export async function ringsOf(addresses: (string | null | undefined)[]): Promise<(address?: string | null) => Ring | undefined> {
  const asked = Array.from(new Set(addresses.flatMap((a) => (a ? [a.toLowerCase()] : []))));
  if (!asked.length) return () => undefined;
  const [users, shelf] = await Promise.all([
    prisma.user.findMany({ where: { address: { in: asked, mode: "insensitive" } }, select: { address: true, verifiedTeam: true } }),
    shelvesOf(asked),
  ]);
  const verified = new Set(users.filter(verifiedAs).map((u) => u.address.toLowerCase()));
  return (address) => (address ? ringOf(verified.has(address.toLowerCase()), shelf(address.toLowerCase())?.medals) : undefined);
}

/** Looks up everyone who signed their post, once each. Anonymous authors are never looked up at all, and neither are their medals. */
export async function authorsOf(posts: Written[]): Promise<(post: Written) => Author> {
  const addresses = Array.from(new Set(posts.filter(named).flatMap((p) => [p.walletAddress, p.walletAddress.toLowerCase()])));
  const [users, shelf] = await Promise.all([
    addresses.length
      ? prisma.user.findMany({
          where: { address: { in: addresses } },
          select: { address: true, username: true, handle: true, discordId: true, level: true, verifiedTeam: true, verifiedRole: true, badges: { orderBy: { awardedAt: "desc" }, take: BADGES, select: { badge: { select: { name: true, icon: true } } } } },
        })
      : [],
    shelvesOf(addresses),
  ]);
  const known = new Map(
    users.map((u): [string, Author] => [
      u.address.toLowerCase(),
      {
        name: u.handle || u.username || short(u.address),
        address: u.address,
        avatar: pictureOf(u),
        level: u.level,
        verified: verifiedAs(u),
        badges: u.badges?.map((b) => b.badge) ?? [],
        trophies: shelf(u.address),
      },
    ])
  );
  return (post) => {
    if (!named(post)) return NOBODY;
    return known.get(post.walletAddress.toLowerCase()) ?? { ...NOBODY, name: short(post.walletAddress), address: post.walletAddress };
  };
}

const short = (address: string) => `${address.slice(0, 6)}...${address.slice(-4)}`;
