import type { ImpactEntry, Prisma, User } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { findImpact, stageOf, TOURNAMENT, type EntryView, type ImpactUpdate } from "@/lib/impact";
import { awardBadge, COMPETED } from "@/lib/world/badges";
import { isBuilderKind, topicOf } from "@/lib/world/builder-board";
import { WorldError } from "@/lib/world/errors";
import { webAddress } from "@/lib/world/web-address";

const amount = z.coerce.number().finite().min(0, "Use a number from zero up.").max(1e12);

export const EnterBody = z.object({
  projectId: z.string().regex(/^[0-9a-f]{24}$/i, "Pick your project."),
  impact: z.string().refine((id) => !!findImpact(id), "Pick what you will change."),
  goal: z.string().trim().min(10, "Say in a sentence what will be different.").max(280),
  start: amount,
});
export const UpdateBody = z.object({ value: amount, proof: webAddress, note: z.string().trim().max(280).nullish() });

const MOST_UPDATES = 100;
const withOwner = { owner: { select: { handle: true, address: true } } } satisfies Prisma.BuilderProjectInclude;
const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

async function views(entries: ImpactEntry[]): Promise<EntryView[]> {
  const projects = await prisma.builderProject.findMany({ where: { id: { in: entries.map((e) => e.projectId) } }, include: withOwner });
  return entries.flatMap((e) => {
    const p = projects.find((x) => x.id === e.projectId);
    if (!p) return [];
    return {
      id: e.id,
      project: { id: p.id, title: p.title, summary: p.summary, emoji: p.emoji, topic: topicOf(p), kind: isBuilderKind(p.kind) ? p.kind : null },
      owner: { name: p.owner.handle ?? short(p.owner.address), address: p.owner.address },
      impact: e.impact,
      goal: e.goal,
      start: e.start,
      updates: e.updates as unknown as ImpactUpdate[],
    };
  });
}

export const listEntries = async () => views(await prisma.impactEntry.findMany({ where: { tournament: TOURNAMENT.id }, orderBy: { createdAt: "asc" } }));
export const impactEntriesOf = async (ownerId: string) => views(await prisma.impactEntry.findMany({ where: { ownerId }, orderBy: { createdAt: "desc" } }));

/** Sign a project up. One entry each, and only by whoever listed it. */
export async function enter(user: User, body: z.infer<typeof EnterBody>) {
  if (stageOf(TOURNAMENT) === "over") throw new WorldError("This tournament has ended.", 409);
  const project = await prisma.builderProject.findUnique({ where: { id: body.projectId } });
  if (!project || project.ownerId !== user.id) throw new WorldError("Pick one of your own projects.", 403);
  const key = { tournament: TOURNAMENT.id, projectId: project.id };
  if (await prisma.impactEntry.findUnique({ where: { tournament_projectId: key } })) throw new WorldError("This project is already in.", 409);
  const entry = await prisma.impactEntry.create({ data: { ...key, ownerId: user.id, impact: body.impact, goal: body.goal, start: body.start, updates: [] } });
  await awardBadge(user.id, COMPETED, project.title);
  return (await views([entry]))[0];
}

async function ownEntry(user: User, id: string) {
  const entry = /^[0-9a-f]{24}$/i.test(id) ? await prisma.impactEntry.findUnique({ where: { id } }) : null;
  if (!entry || entry.ownerId !== user.id) throw new WorldError("This entry is not here.", 404);
  return entry;
}

/** Where the number is now, with a link anyone can check. Only while the tournament runs. */
export async function update(user: User, id: string, { value, proof, note }: z.infer<typeof UpdateBody>) {
  const entry = await ownEntry(user, id);
  if (entry.tournament !== TOURNAMENT.id || stageOf(TOURNAMENT) !== "running") throw new WorldError("Updates open when the tournament starts.", 409);
  if (entry.updates.length >= MOST_UPDATES) throw new WorldError("That is the most updates one project can add.", 409);
  const step = { value, proof, note: note || null, at: new Date().toISOString() };
  return (await views([await prisma.impactEntry.update({ where: { id }, data: { updates: { push: step } } })]))[0];
}

export async function withdraw(user: User, id: string) {
  await ownEntry(user, id);
  await prisma.impactEntry.delete({ where: { id } });
}
