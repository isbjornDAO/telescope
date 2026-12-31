import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { findStory, STORIES } from "@/lib/stories";
import type { Viewer } from "@/lib/world/audience";
import { WorldError } from "@/lib/world/errors";
import type { Subject } from "./about";
import { linkOf } from "./linked";
import type { Reaction } from "./reactions";
import type { UpdateView } from "./types";

/**
 * What is official: news and trips from organisations, and what a verified person started under their own name.
 * Everyone reads it and reacts to it. Only verified people reply, under their own name.
 *
 * It all rests on `User.verifiedTeam`, which only an admin can set. News we gathered from an organisation's own
 * site is official news, but the organisation gets its tick only once somebody who works there is verified.
 */
const VERIFIED = { verifiedTeam: { in: STORIES.map((s) => s.id) } };

export const isVerified = (user: { verifiedTeam?: string | null }) => Boolean(findStory(user.verifiedTeam ?? ""));

/** Under news or a trip. A story is Telescope's own writing, so anyone can talk about it. */
export const isOrgNews = (about: string | null | undefined) => /^(news|trip):/.test(about ?? "");
export const isStory = (about: string | null | undefined) => (about ?? "").startsWith("story:");

/**
 * Conversations a verified person started under their own name. The filter asks for the signed post, so one
 * they started anonymously is never listed here: that would say who wrote it.
 */
export async function startedByVerified(): Promise<Prisma.ThreadWhereInput> {
  const people = await prisma.user.findMany({ where: VERIFIED, select: { address: true } });
  const addresses = people.flatMap(({ address }) => [address, address.toLowerCase()]);
  return { ownerAddress: { in: addresses }, posts: { some: { isOp: true, anonymous: false } } };
}

interface Started { id: string; about?: string | null; ownerAddress?: string | null }

/** Which of these conversations are official. The page and the check before writing both ask here. */
export async function officialAmong(threads: Started[]): Promise<Set<string>> {
  const official = new Set(threads.filter((t) => isOrgNews(t.about)).map((t) => t.id));
  const rest = threads.filter((t) => t.ownerAddress && !isOrgNews(t.about) && !isStory(t.about));
  if (!rest.length) return official;
  const owners = rest.flatMap((t) => [t.ownerAddress!, t.ownerAddress!.toLowerCase()]);
  const people = await prisma.user.findMany({ where: { ...VERIFIED, address: { in: owners } }, select: { address: true } });
  const verified = new Set(people.map((p) => p.address.toLowerCase()));
  const theirs = rest.filter((t) => verified.has(t.ownerAddress!.toLowerCase())).map((t) => t.id);
  if (!theirs.length) return official;
  // It is official for as long as the signed post that started it stands. Their later replies do not stand in for it.
  const signed = await prisma.post.findMany({ where: { threadId: { in: theirs }, isOp: true, anonymous: false }, orderBy: { createdAt: "asc" }, select: { threadId: true, removed: true } });
  const first = new Map<string, boolean>();
  for (const p of signed) if (!first.has(p.threadId)) first.set(p.threadId, !p.removed);
  first.forEach((stands, id) => stands && official.add(id));
  return official;
}

/** Isbjorn makes Telescope, so its own page needs nobody to vouch for it. */
export const OURS = STORIES.filter((s) => s.by === "Isbjorn").map((s) => s.id);

/** Organisations with a verified person. Only these, and our own, get the organisation tick. */
export async function confirmedTeams(): Promise<Set<string>> {
  const people = await prisma.user.findMany({ where: VERIFIED, select: { verifiedTeam: true } });
  return new Set([...OURS, ...people.flatMap((p) => p.verifiedTeam ?? [])]);
}

const CLOSED = "Only verified people and organisations can reply to official posts.";
const UNSIGNED = "Replies to official posts carry your name. Switch off Anonymous first.";

/**
 * Stops everyone else before a word is saved. An anonymous reply is refused too: so few people may reply here
 * that it would give away who wrote it.
 */
export function assertMayReply(actor: { verifiedTeam?: string | null }, anonymous: boolean) {
  if (!isVerified(actor)) throw new WorldError(CLOSED, 403);
  if (anonymous) throw new WorldError(UNSIGNED, 403);
}

/** The same for a conversation that has started. People can always ask a verified host things at their live event. */
export async function assertMayJoin(actor: { verifiedTeam?: string | null }, thread: Started, anonymous: boolean) {
  if (!(await officialAmong([thread])).has(thread.id)) return;
  if (await prisma.liveEvent.findFirst({ where: { threadId: thread.id, cancelled: false }, select: { id: true } })) return;
  assertMayReply(actor, anonymous);
}

/** News nobody has talked about yet, ready to show. */
export const updateView = (subject: Subject, at: number, reactions: Reaction[], viewer: Viewer, confirmed: Set<string>): UpdateView => ({
  type: "update",
  key: subject.key,
  at: new Date(at).toISOString(),
  reactions,
  linked: linkOf(subject),
  official: isOrgNews(subject.key),
  confirmed: confirmed.has(subject.team.id),
  canReply: !isOrgNews(subject.key) || Boolean(viewer.verified),
});
