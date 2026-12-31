import type { ImpactEntry, Prisma, User } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { findImpact, PROOF_DAYS, stageOf, TOURNAMENT, type Check, type EntryView, type ImpactUpdate, type VoteView } from "@/lib/impact";
import { awardBadge, COMPETED } from "@/lib/world/badges";
import { isBuilderKind, topicOf } from "@/lib/world/builder-board";
import { decryptJson, encryptJson, voterKey } from "@/lib/world/crypto";
import { WorldError } from "@/lib/world/errors";
import { isPlatformAdmin } from "@/lib/world/session";
import { webAddress } from "@/lib/world/web-address";

const DAY = 86_400_000;
const amount = z.coerce.number().finite().min(0, "Use a number from zero up.").max(1e12);
const lately = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the day.")
  .refine((day) => {
    const ago = Date.now() - Date.parse(day);
    // A day ahead is fine: it may already be tomorrow where they are.
    return ago > -DAY && ago < (PROOF_DAYS + 1) * DAY;
  }, `Use a result from the last ${PROOF_DAYS} days.`);

export const EnterBody = z.object({
  projectId: z.string().regex(/^[0-9a-f]{24}$/i, "Pick your project."),
  impact: z.string().refine((id) => !!findImpact(id), "Pick what you change."),
  goal: z.string().trim().min(10, "Say in a sentence what will be different.").max(280),
  start: amount.refine((n) => n > 0, "Enter once your project has a result. It can be small."),
  proof: webAddress,
  provenAt: lately,
});
export const UpdateBody = z.object({ value: amount, proof: webAddress, note: z.string().trim().max(280).nullish() });
export const CheckBody = z.object({ check: z.enum(["in", "more"]), note: z.string().trim().max(280).nullish() });
export const VoteBody = z.object({ entryId: z.string().regex(/^[0-9a-f]{24}$/i) });

const MOST_UPDATES = 100;
const withOwner = { owner: { select: { handle: true, address: true } } } satisfies Prisma.BuilderProjectInclude;
const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

const sees = (e: ImpactEntry, viewer: User | null) => e.check === "in" || (viewer !== null && (e.ownerId === viewer.id || isPlatformAdmin(viewer)));

async function views(all: ImpactEntry[], viewer: User | null): Promise<EntryView[]> {
  const entries = all.filter((e) => sees(e, viewer));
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
      proof: e.proof,
      provenAt: e.provenAt.toISOString().slice(0, 10),
      check: e.check as Check,
      checkNote: e.checkNote,
      updates: e.updates as unknown as ImpactUpdate[],
    };
  });
}

/** Everyone sees the projects whose proof holds. Owners also see their own, and admins see what is left to check. */
export const listEntries = async (viewer: User | null) => views(await prisma.impactEntry.findMany({ where: { tournament: TOURNAMENT.id }, orderBy: { createdAt: "asc" } }), viewer);
export const impactEntriesOf = async (ownerId: string) => views(await prisma.impactEntry.findMany({ where: { ownerId }, orderBy: { createdAt: "desc" } }), null);

/** Sign a project up with a result it already has. Entering again with better proof puts it back in the queue. */
export async function enter(user: User, body: z.infer<typeof EnterBody>) {
  const stage = stageOf(TOURNAMENT);
  if (stage === "soon") throw new WorldError("The tournament is not open yet.", 409);
  if (stage === "over") throw new WorldError("This tournament has ended.", 409);
  const project = await prisma.builderProject.findUnique({ where: { id: body.projectId } });
  if (!project || project.ownerId !== user.id) throw new WorldError("Pick one of your own projects.", 403);
  const tournament_projectId = { tournament: TOURNAMENT.id, projectId: project.id };
  const before = await prisma.impactEntry.findUnique({ where: { tournament_projectId } });
  if (before?.check === "in") throw new WorldError("This project is already in.", 409);
  const said = { impact: body.impact, goal: body.goal, start: body.start, proof: body.proof, provenAt: new Date(body.provenAt), check: "waiting", checkNote: null };
  const entry = await prisma.impactEntry.upsert({ where: { tournament_projectId }, create: { ...tournament_projectId, ownerId: user.id, updates: [], ...said }, update: said });
  return (await views([entry], user))[0];
}

/** An admin has opened the proof. Admins only: the route checks. */
export async function checkEntry(admin: User, id: string, { check, note }: z.infer<typeof CheckBody>) {
  const entry = /^[0-9a-f]{24}$/i.test(id) ? await prisma.impactEntry.findUnique({ where: { id } }) : null;
  if (!entry) throw new WorldError("This entry is not here.", 404);
  const saved = await prisma.impactEntry.update({ where: { id }, data: { check, checkNote: check === "more" ? note || null : null } });
  const [view] = await views([saved], admin);
  if (check === "in" && view) await awardBadge(entry.ownerId, COMPETED, view.project.title);
  return view;
}

const BALLOT = `tournament:${TOURNAMENT.id}`;

/** Totals only. No ballot, and no list of who voted, ever leaves the server; you get your own back. */
export async function voteView(viewer: User | null): Promise<VoteView> {
  const [ballots, open] = await Promise.all([
    prisma.rankedBallot.findMany({ where: { questionId: BALLOT }, select: { voterKey: true, ciphertext: true } }),
    prisma.impactEntry.findMany({ where: { tournament: TOURNAMENT.id, check: "in" }, select: { id: true } }),
  ]);
  // One vote per account, even if two saves raced each other. A vote for a project that left does not count.
  const inIt = new Set(open.map((e) => e.id));
  const picks = Array.from(new Map(ballots.map((b) => [b.voterKey, decryptJson<string>(b.ciphertext)]))).filter(([, id]) => inIt.has(id));
  const mine = viewer && voterKey(BALLOT, viewer.id);
  return {
    votes: picks.length,
    mine: picks.find(([key]) => key === mine)?.[1] ?? null,
    result: stageOf(TOURNAMENT) === "over" ? Array.from(inIt, (id) => ({ id, votes: picks.filter(([, p]) => p === id).length })).sort((a, b) => b.votes - a.votes) : null,
  };
}

/** One vote each, for somebody else's project. You can change it until the end. */
export async function vote(user: User, { entryId }: z.infer<typeof VoteBody>) {
  const stage = stageOf(TOURNAMENT);
  if (stage === "soon") throw new WorldError("Voting is not open yet.", 409);
  if (stage === "over") throw new WorldError("Voting has closed.", 409);
  const entry = await prisma.impactEntry.findUnique({ where: { id: entryId } });
  if (!entry || entry.tournament !== TOURNAMENT.id || entry.check !== "in") throw new WorldError("This project is not in the tournament.", 404);
  if (entry.ownerId === user.id) throw new WorldError("Vote for somebody else's project.", 403);
  const key = { questionId: BALLOT, voterKey: voterKey(BALLOT, user.id) };
  const ciphertext = encryptJson(entryId);
  await prisma.rankedBallot.upsert({ where: { questionId_voterKey: key }, create: { ...key, ciphertext }, update: { ciphertext } });
  return voteView(user);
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
  if (entry.check !== "in") throw new WorldError("Your first proof is still being checked.", 409);
  if (entry.updates.length >= MOST_UPDATES) throw new WorldError("That is the most updates one project can add.", 409);
  const step = { value, proof, note: note || null, at: new Date().toISOString() };
  return (await views([await prisma.impactEntry.update({ where: { id }, data: { updates: { push: step } } })], user))[0];
}

export async function withdraw(user: User, id: string) {
  await ownEntry(user, id);
  await prisma.impactEntry.delete({ where: { id } });
}
