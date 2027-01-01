import type { ChatMessage } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hmacHex } from "@/lib/world/crypto";
import { WorldError } from "@/lib/world/errors";
import { isPlatformAdmin } from "@/lib/world/session";
import { authorsOf, type Author } from "./authors";
import { ringOf, type Ring } from "@/lib/trophies";

const SECOND = 1000;
const HOUR = 3600 * SECOND;
const SHOWN = 60;
const RECENT = 24 * HOUR;
const KEEP = 7 * 24 * HOUR;
/** One person says at most one thing per gap, and so many in a stretch. */
const GAP = 2 * SECOND;
const STRETCH = { time: 300 * SECOND, most: 20 };

export const ChatBody = z.object({
  text: z.string().trim().min(1, "Write something first.").max(300, "Keep it under 300 characters."),
  anonymous: z.boolean().optional(),
});
export type ChatBody = z.infer<typeof ChatBody>;

/** One line of chat. The same for every reader, so nothing in it depends on who is asking. */
export interface ChatLine {
  id: string;
  text: string;
  createdAt: string;
  seed: string;
  author: Pick<Author, "name" | "address" | "avatar" | "verified">;
  /** Round the writer's picture, as beside a post. A nameless line has none. */
  ring?: Ring;
}

interface Person { address: string; discordId?: string | null }

const before = (ms: number) => new Date(Date.now() - ms);
const isId = (id: string) => /^[0-9a-f]{24}$/.test(id);

async function openRoom(room: string | null) {
  if (room === "guide") return room;
  const id = room?.startsWith("event:") ? room.slice(6) : "";
  const event = isId(id) ? await prisma.liveEvent.findUnique({ where: { id }, select: { cancelled: true } }) : null;
  if (!room || !event || event.cancelled) throw new WorldError("This chat is not here.", 404);
  return room;
}

/** Keyed, so knowing an address does not give the seed, and it does not follow anybody to another room. */
const seedIn = (room: string, address: string) => hmacHex("chat", room, address.toLowerCase()).slice(0, 8);

async function linesFrom(messages: ChatMessage[]): Promise<ChatLine[]> {
  const written = messages.map((m) => ({ walletAddress: m.address, anonymous: m.anonymous }));
  const authorOf = await authorsOf(written);
  return messages.map((m, i) => {
    const { name, address, avatar, verified, trophies } = authorOf(written[i]);
    return { id: m.id, text: m.text, createdAt: m.createdAt.toISOString(), seed: address ?? seedIn(m.room, m.address), author: { name, address, avatar, verified }, ring: ringOf(verified, trophies?.medals) };
  });
}

export async function readChat(asked: string | null) {
  const room = await openRoom(asked);
  const newest = await prisma.chatMessage.findMany({ where: { room, removed: false, createdAt: { gte: before(RECENT) } }, orderBy: { createdAt: "desc" }, take: SHOWN });
  return linesFrom(newest.reverse());
}

/** Anonymous unless the writer says otherwise. */
export async function sayInChat({ address }: Person, asked: string | null, { text, anonymous = true }: ChatBody) {
  const room = await openRoom(asked);
  // Counted over every room, and with what was taken down, so neither is a way around it.
  const lately = await prisma.chatMessage.findMany({ where: { address, createdAt: { gte: before(STRETCH.time) } }, orderBy: { createdAt: "desc" }, take: STRETCH.most });
  if (lately[0] && lately[0].createdAt > before(GAP)) throw new WorldError("That was quick. Wait a second, then send it again.", 429);
  if (lately.length >= STRETCH.most) throw new WorldError("You have said a lot. Give it a few minutes.", 429);
  await prisma.chatMessage.deleteMany({ where: { createdAt: { lt: before(KEEP) } } });
  const [line] = await linesFrom([await prisma.chatMessage.create({ data: { room, address, text, anonymous } })]);
  return line;
}

/** The writer takes it back, or an admin takes it down. Nobody else learns whose it was. */
export async function removeFromChat(user: Person, id: string) {
  const message = isId(id) ? await prisma.chatMessage.findUnique({ where: { id } }) : null;
  const own = message?.address.toLowerCase() === user.address.toLowerCase();
  if (!message || message.removed || (!own && !isPlatformAdmin(user))) throw new WorldError("That message is not here.", 404);
  await prisma.chatMessage.update({ where: { id }, data: { removed: true } });
}
