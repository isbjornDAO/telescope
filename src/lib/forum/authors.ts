import { prisma } from "@/lib/prisma";
import { findStory } from "@/lib/stories";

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
}

export interface Verified { team: string; name: string; role: string | null }

/** A person's checked link to a team, ready to show. */
export function verifiedAs(user: { verifiedTeam?: string | null; verifiedRole?: string | null }): Verified | null {
  const team = findStory(user.verifiedTeam ?? "");
  return team ? { team: team.id, name: team.by, role: user.verifiedRole || null } : null;
}

const NOBODY: Author = { name: "Anonymous", address: null, avatar: null, level: null, verified: null, badges: [] };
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

/** Looks up everyone who signed their post, once each. Anonymous authors are never looked up at all. */
export async function authorsOf(posts: Written[]): Promise<(post: Written) => Author> {
  const addresses = Array.from(new Set(posts.filter(named).flatMap((p) => [p.walletAddress, p.walletAddress.toLowerCase()])));
  const users = addresses.length
    ? await prisma.user.findMany({
        where: { address: { in: addresses } },
        select: { address: true, username: true, handle: true, discordId: true, level: true, verifiedTeam: true, verifiedRole: true, badges: { orderBy: { awardedAt: "desc" }, take: BADGES, select: { badge: { select: { name: true, icon: true } } } } },
      })
    : [];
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
      },
    ])
  );
  return (post) => {
    if (!named(post)) return NOBODY;
    return known.get(post.walletAddress.toLowerCase()) ?? { ...NOBODY, name: short(post.walletAddress), address: post.walletAddress };
  };
}

const short = (address: string) => `${address.slice(0, 6)}...${address.slice(-4)}`;
