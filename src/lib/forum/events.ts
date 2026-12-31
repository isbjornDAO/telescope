import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { eventView, streamFrom } from "@/lib/live";
import { findStory, storyBoard } from "@/lib/stories";
import { WorldError } from "@/lib/world/errors";
import { isPlatformAdmin, requireWorldUser } from "@/lib/world/session";
import { startThread } from "./write";

const HOUR = 3_600_000;
const KEEP = 60 * 24 * HOUR;

export const EventBody = z.object({
  title: z.string().trim().min(3, "Give it a name.").max(120),
  text: z.string().trim().min(10, "Say in a sentence what it is about.").max(2000),
  startsAt: z.coerce.date(),
  minutes: z.coerce.number().int().min(10).max(720),
  guest: z.string().trim().max(120).nullish(),
  team: z.string().refine((id) => !!findStory(id), "That team is not here.").nullish(),
  streamUrl: z
    .string()
    .trim()
    .refine((link) => !!streamFrom(link), "Use a link from YouTube, Twitch, Vimeo or X.")
    .nullish(),
});
export type EventBody = z.infer<typeof EventBody>;

/** Admins can put anything on. A verified person can put on events for their own team. */
export async function requireHost(req: NextRequest) {
  const user = await requireWorldUser(req);
  const admin = isPlatformAdmin(user);
  if (!admin && !user.verifiedTeam) throw new WorldError("Only verified people can add a live event.", 403);
  return { user, admin };
}

const fields = (body: EventBody) => ({
  title: body.title,
  text: body.text,
  startsAt: body.startsAt,
  endsAt: new Date(body.startsAt.getTime() + body.minutes * 60_000),
  guest: body.guest || null,
  team: body.team || null,
  streamUrl: body.streamUrl || null,
});

/** Coming, on now, and the last two months for anyone who missed one. */
export async function listEvents() {
  const events = await prisma.liveEvent.findMany({ where: { cancelled: false, endsAt: { gte: new Date(Date.now() - KEEP) } }, orderBy: { startsAt: "asc" } });
  return events.map(eventView);
}

/** Its conversation starts with it, so people can ask before it begins. */
export async function addEvent({ user, admin }: Awaited<ReturnType<typeof requireHost>>, body: EventBody) {
  const data = { ...fields(body), ...(!admin && { team: user.verifiedTeam }) };
  if (data.endsAt.getTime() < Date.now()) throw new WorldError("That time has already passed.", 400);
  const team = findStory(data.team ?? "");
  const { threadId } = await startThread(user, team ? storyBoard(team) : "gen", {
    comment: data.text,
    subject: data.title,
    anonymous: false,
    audience: { kind: "everyone" },
  });
  return eventView(await prisma.liveEvent.create({ data: { ...data, threadId, createdBy: user.address } }));
}

async function ownEvent({ user, admin }: Awaited<ReturnType<typeof requireHost>>, id: string) {
  const event = /^[0-9a-f]{24}$/i.test(id) ? await prisma.liveEvent.findUnique({ where: { id } }) : null;
  if (!event || event.cancelled || (!admin && event.createdBy !== user.address)) throw new WorldError("This event is not here.", 404);
  return event;
}

export async function changeEvent(host: Awaited<ReturnType<typeof requireHost>>, id: string, body: EventBody) {
  const event = await ownEvent(host, id);
  return eventView(await prisma.liveEvent.update({ where: { id: event.id }, data: { ...fields(body), ...(!host.admin && { team: event.team }) } }));
}

/** Leaves the calendar. What people said stays in Community. */
export async function cancelEvent(host: Awaited<ReturnType<typeof requireHost>>, id: string) {
  const event = await ownEvent(host, id);
  await prisma.liveEvent.update({ where: { id: event.id }, data: { cancelled: true } });
}
