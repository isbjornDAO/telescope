import type { LinkedPost } from "@prisma/client";
import { z } from "zod";
import { publicTeams } from "@/lib/partner-list";
import { waitsForYes } from "@/lib/partners";
import { prisma } from "@/lib/prisma";
import { findStory } from "@/lib/stories";
import { findSubject, linkedId, linkedKey, linkedSubject, type Linked, type Subject } from "./about";

/** What an admin fills in to bring a team's post onto Telescope. */
export const LinkBody = z.object({
  team: z.string().refine((id) => !!findStory(id), "Pick a project."),
  title: z.string().trim().min(5, "Say in a line what it is about.").max(200),
  url: z.string().trim().url("Paste the link to the post.").startsWith("https://", "Use a link that starts with https."),
  by: z.string().trim().max(80).nullish(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the day it came out."),
});

const MOST = 200;

const view = (p: LinkedPost): Linked => ({ title: p.title, url: p.url, date: p.postedAt.toISOString().slice(0, 10), by: p.by });
const subject = (p: LinkedPost) => linkedSubject(linkedKey(p.team, p.id), view(p));

/** The posts an admin linked in, newest first. */
export async function linkedIn({ board, teams }: { board?: string | null; teams?: string[] | null }): Promise<Subject[]> {
  const rows = await prisma.linkedPost.findMany({ where: { NOT: { removed: true }, ...(teams && { team: { in: teams } }) }, orderBy: { postedAt: "desc" }, take: MOST });
  return rows.flatMap((p) => subject(p) ?? []).filter((s) => !board || s.board === board);
}

/** Anything people can talk about, from the source files or linked in. Not an organisation that is not public here, or what it published. */
export async function subjectOf(key: unknown): Promise<Subject | undefined> {
  const id = linkedId(key);
  const found = id ? await linkedInAs(id, key) : findSubject(key);
  return waitsForYes(found?.key, await publicTeams()) ? undefined : found;
}

async function linkedInAs(id: string, key: unknown) {
  const post = await prisma.linkedPost.findUnique({ where: { id } });
  return post && !post.removed && linkedKey(post.team, post.id) === key ? subject(post) : undefined;
}

/** What the browser needs to show each linked post among these keys. */
export async function linkedOf(keys: string[]): Promise<Map<string, Linked>> {
  const ids = keys.flatMap((k) => linkedId(k) ?? []);
  const rows = ids.length ? await prisma.linkedPost.findMany({ where: { id: { in: ids } } }) : [];
  return new Map(rows.map((p) => [linkedKey(p.team, p.id), view(p)]));
}

/** The same for a subject already in hand. Null for the ones the browser knows by itself. */
export const linkOf = (s: Subject): Linked | null => (linkedId(s.key) ? { title: s.title, url: s.url, date: s.date, by: s.by ?? null } : null);

export async function linkPost(addedBy: string, { team, title, url, by, date }: z.infer<typeof LinkBody>) {
  const post = await prisma.linkedPost.create({ data: { team, title, url, by: by || null, postedAt: new Date(date), addedBy } });
  return linkedKey(post.team, post.id);
}

/** It leaves Stories. What people said about it stays in the database. */
export async function unlinkPost(key: string) {
  const id = linkedId(key);
  if (id) await prisma.linkedPost.updateMany({ where: { id }, data: { removed: true } });
}
