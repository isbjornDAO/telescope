import type { Thread } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { notifyNewReply, notifyNewThread } from "@/lib/discord/notify";
import { FORUM_BOARDS, RETIRED } from "@/lib/forum-boards";
import { resolveAttachment } from "@/lib/storage/media";
import { isRestricted, parseAudience, serializeAudience, type Audience } from "@/lib/world/audience";
import { stillBuilding } from "@/lib/world/badges";
import { hmacHex } from "@/lib/world/crypto";
import { WorldError } from "@/lib/world/errors";
import { pace } from "@/lib/world/pace";
import { awardPostXP } from "@/lib/xp-system";
import { isShared, isUnderNews, titleOf, type Subject } from "./about";
import { assertMayJoin, assertMayReply, isOrgNews } from "./official";
import { threadAbout } from "./stream";

/** What a person sends when they say something. Who may read it is parsed from the same body by `audienceFromBody`. */
export const Say = z.object({
  comment: z.string().trim().min(1, "Write something first.").max(10_000, "Keep it under 10,000 characters."),
  subject: z.string().trim().max(200).nullish(),
  imageHash: z.string().nullish(),
  /** Anonymous unless the author says otherwise. */
  anonymous: z.boolean().default(true),
  /** The post in the same conversation that this one answers. */
  replyTo: z.string().regex(/^[0-9a-f]{24}$/i).nullish(),
  /** Something they are building, or something for a competition. */
  kind: z.enum(["build", "compete"]).nullish(),
});
export type Say = z.infer<typeof Say> & { audience: Audience };

/** The account the session belongs to, straight from the database. */
interface Actor { address: string; username: string | null; verifiedTeam?: string | null; discordId?: string | null }

/** The same person gets the same id on one board and another id on the next. Keyed, so knowing an address does not give the id. */
const posterId = (address: string, board: string) => hmacHex("poster", board, address.toLowerCase()).slice(0, 8);

function attachmentOf(say: Say) {
  const attachment = resolveAttachment(say.imageHash, process.env.R2_PUBLIC_URL);
  if (!attachment.ok) throw new WorldError(attachment.error, 400);
  return attachment.url;
}

async function boardNamed(name: string) {
  // The old blockchain boards stay readable and take nothing new.
  if (RETIRED.has(name)) throw new WorldError("That community is closed. Its old posts stay readable.", 403);
  const board = await prisma.board.findUnique({ where: { name } });
  if (board) return board;
  const offered = FORUM_BOARDS.find((b) => b.name === name);
  if (!offered) throw new WorldError("That topic is not here.", 404);
  return prisma.board.upsert({ where: { name }, create: offered, update: {} });
}

export async function startThread(actor: Actor, boardName: string, say: Say, about?: Subject) {
  const imageUrl = attachmentOf(say);
  const board = await boardNamed(boardName);
  // Everyone can join in on what a team published.
  const audience: Audience = about && isShared(about) ? { kind: "everyone" } : say.audience;
  await pace(actor, about && isShared(about) ? "replies" : "posts");
  const xp = await awardPostXP(actor.address);

  const { thread, post } = await prisma.$transaction(async (tx) => {
    const thread = await tx.thread.create({
      data: {
        boardId: board.id,
        subject: say.subject || null,
        audience: serializeAudience(audience) as never,
        ownerAddress: actor.address,
        about: about?.key ?? null,
        kind: say.kind ?? null,
      },
    });
    const post = await tx.post.create({
      data: {
        threadId: thread.id,
        comment: say.comment,
        imageHash: imageUrl,
        walletAddress: actor.address,
        posterId: posterId(actor.address, board.name),
        isOp: !say.anonymous,
        anonymous: say.anonymous,
      },
    });
    return { thread, post };
  });
  // Counted on its own: people who post on one topic at the same moment don't wait for each other. The same in `addReply`.
  await prisma.board.update({ where: { id: board.id }, data: { totalThreadsCreated: { increment: 1 } } });

  // Only for a signed post: a new badge on a profile would say who wrote an anonymous one.
  if (say.kind === "build" && !say.anonymous) await stillBuilding(actor.address);

  // Discord is public: only what everyone may read goes there, and a name only when it was signed.
  if (!isRestricted(audience) && !isRestricted(parseAudience(board.audience)))
    void notifyNewThread({
      title: say.subject || about?.title || "Untitled Thread",
      boardName: board.name,
      username: (!say.anonymous && actor.username) || undefined,
      anonymous: say.anonymous,
      preview: say.comment,
      threadId: thread.id,
      imageUrl,
    });
  return { threadId: thread.id, postId: post.id, imageUrl, ...xpOf(xp) };
}

/** The caller has checked that this person may read the thread. */
export async function addReply(actor: Actor, thread: Thread & { board: { name: string; audience: unknown } }, say: Say) {
  await assertMayJoin(actor, thread, say.anonymous);
  const imageUrl = attachmentOf(say);
  const answered = say.replyTo ? await prisma.post.findFirst({ where: { id: say.replyTo, threadId: thread.id } }) : null;
  if (say.replyTo && (!answered || answered.removed)) throw new WorldError("The post you are answering is not here any more.", 404);
  // An answer to a post only some people can read stays with those people.
  if (answered && !isRestricted(say.audience) && isRestricted(parseAudience(answered.audience))) say = { ...say, audience: parseAudience(answered.audience) };
  await pace(actor, "replies");
  const xp = await awardPostXP(actor.address);
  const first = await firstOf(thread.id);
  // "Started this" only shows when they signed the first post too, and it still stands. Otherwise a signed reply would name its author.
  const own = thread.ownerAddress?.toLowerCase() === actor.address.toLowerCase() && Boolean(first?.isOp && first.anonymous === false && !first.removed);

  const [post] = await Promise.all([
    prisma.post.create({
      data: {
        threadId: thread.id,
        comment: say.comment,
        imageHash: imageUrl,
        walletAddress: actor.address,
        posterId: posterId(actor.address, thread.board.name),
        isOp: own && !say.anonymous,
        anonymous: say.anonymous,
        audience: serializeAudience(say.audience) as never,
        replyTo: answered?.id ?? null,
      },
    }),
    prisma.thread.update({ where: { id: thread.id }, data: { bumpedAt: new Date(), replyCount: { increment: 1 } } }),
  ]);

  if (![say.audience, parseAudience(thread.audience), parseAudience(thread.board.audience)].some(isRestricted))
    void notifyNewReply({
      threadTitle: titleOf(thread, first) || "Untitled Thread",
      threadId: thread.id,
      boardName: thread.board.name,
      username: (!say.anonymous && actor.username) || undefined,
      anonymous: say.anonymous,
      preview: say.comment,
      imageUrl,
    });
  return { threadId: thread.id, postId: post.id, ...xpOf(xp) };
}

/** Say something about a team's news, trip or story. The first person to do so starts the conversation. */
export async function commentOn(actor: Actor, subject: Subject, say: Say) {
  const started = isShared(subject) ? await threadAbout(subject.key) : null;
  if (!started && isOrgNews(subject.key)) assertMayReply(actor, say.anonymous);
  if (!started) return startThread(actor, subject.board, { ...say, subject: isShared(subject) ? subject.title : say.subject }, subject);
  const thread = await prisma.thread.findUniqueOrThrow({ where: { id: started.id }, include: { board: { select: { name: true, audience: true } } } });
  return addReply(actor, thread, say);
}

const firstOf = (threadId: string) =>
  prisma.post.findFirst({ where: { threadId }, orderBy: { createdAt: "asc" }, select: { id: true, isOp: true, anonymous: true, removed: true } });

/**
 * An author takes back their own words. The place stays, so replies still make sense; what was said is gone.
 * With the first post goes everything that came with it: its title, that it was something they are building, its
 * place at the top, and "Started this" on anything else they said here. A headline is not theirs, so it stays.
 */
export async function deletePost(actor: Actor, postId: string) {
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { walletAddress: true, threadId: true, removed: true } });
  if (!post || post.walletAddress.toLowerCase() !== actor.address.toLowerCase()) throw new WorldError("That post is not here.", 404);
  // What a moderator took down stays taken down.
  await prisma.post.update({ where: { id: postId }, data: { comment: "", imageHash: null, removed: post.removed || "author" } });
  await prisma.reaction.deleteMany({ where: { target: postId } });
  if ((await firstOf(post.threadId))?.id !== postId) return;
  const { about } = await prisma.thread.findUniqueOrThrow({ where: { id: post.threadId }, select: { about: true } });
  await prisma.post.updateMany({ where: { threadId: post.threadId }, data: { isOp: false } });
  await prisma.thread.update({ where: { id: post.threadId }, data: { kind: null, pinnedAt: null, ...(!isUnderNews(about) && { subject: null }) } });
}

const xpOf = (xp: Awaited<ReturnType<typeof awardPostXP>>) => ({ xpAwarded: xp.xpAwarded, newXp: xp.newXp, newLevel: xp.newLevel });
