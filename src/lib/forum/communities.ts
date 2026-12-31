import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { discordAvatar, ringsOf } from "@/lib/forum/authors";
import type { Ring } from "@/lib/trophies";
import { WorldError } from "@/lib/world/errors";
import { isPlatformAdmin } from "@/lib/world/session";

/** A community as everyone sees it: how many joined and who runs it. Never who the members are. */
export interface CommunityView {
  name: string;
  members: number;
  mods: Person[];
  joined: boolean;
  /** You run this one. */
  mod: boolean;
  /** You asked to help run it. */
  asked: boolean;
  /** People who asked, for admins only. */
  asking?: Person[];
}
export interface Person { name: string; address: string; avatar: string | null; /** Round their picture: blue once verified, else their best medal. */ ring?: Ring }
/** Somebody who helps run the place, and where. */
export interface Helper extends Person { boards: string[]; role?: string }

const offered = (name: string) => {
  if (!FORUM_BOARDS.some((b) => b.name === name)) throw new WorldError("That community is not here.", 404);
  return name;
};
const low = (a: string) => a.toLowerCase();

export async function communities(user: User | null): Promise<CommunityView[]> {
  const admin = Boolean(user && isPlatformAdmin(user));
  const [counts, mine, public_] = await Promise.all([
    prisma.boardMember.groupBy({ by: ["board"], _count: { _all: true } }),
    user ? prisma.boardMember.findMany({ where: { address: low(user.address) } }) : [],
    prisma.boardMember.findMany({ where: admin ? { OR: [{ mod: true }, { asked: true }] } : { mod: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const people = await prisma.user.findMany({ where: { address: { in: public_.map((m) => m.address), mode: "insensitive" } }, select: { address: true, handle: true, username: true, discordId: true } });
  const faces = new Map(await Promise.all(people.map(async (u) => [low(u.address), u.discordId ? await discordAvatar(u.discordId) : null] as const)));
  const ring = await ringsOf(people.map((u) => u.address));
  const person = (address: string): Person => {
    const p = people.find((u) => low(u.address) === address);
    return { address, name: p?.handle || p?.username || `${address.slice(0, 6)}...${address.slice(-4)}`, avatar: faces.get(address) ?? null, ring: ring(address) };
  };
  return FORUM_BOARDS.map(({ name }) => {
    const me = mine.find((m) => m.board === name);
    const here = public_.filter((m) => m.board === name);
    return {
      name,
      members: counts.find((c) => c.board === name)?._count._all ?? 0,
      mods: here.filter((m) => m.mod).map((m) => person(m.address)),
      joined: Boolean(me),
      mod: Boolean(me?.mod),
      asked: Boolean(me?.asked),
      ...(admin && { asking: here.filter((m) => m.asked && !m.mod).map((m) => person(m.address)) }),
    };
  });
}

export async function join(user: User, name: string, on: boolean, ask = false) {
  const board_address = { board: offered(name), address: low(user.address) };
  if (on) await prisma.boardMember.upsert({ where: { board_address }, create: { ...board_address, asked: ask }, update: ask ? { asked: true } : {} });
  else await prisma.boardMember.deleteMany({ where: board_address });
}

/** An admin says who helps run a community, or that they no longer do. */
export async function setMod(name: string, address: string, mod: boolean) {
  const board_address = { board: offered(name), address: low(address) };
  if (!(await prisma.boardMember.findUnique({ where: { board_address } }))) throw new WorldError("They need to join first.", 404);
  await prisma.boardMember.update({ where: { board_address }, data: { mod, asked: false } });
}

/** The communities this person looks after. Null means all of them: an admin. */
export async function looksAfter(user: User): Promise<string[] | null> {
  if (isPlatformAdmin(user)) return null;
  const mine = await prisma.boardMember.findMany({ where: { address: low(user.address), mod: true }, select: { board: true } });
  if (!mine.length) throw new WorldError("Only a mod can do that.", 403);
  return mine.map((m) => m.board);
}

export function assertLooksAfter(boards: string[] | null, board: string) {
  if (boards && !boards.includes(board)) throw new WorldError("You are not a mod of this community.", 403);
}
