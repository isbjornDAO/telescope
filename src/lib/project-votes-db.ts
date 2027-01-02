import { prisma } from "@/lib/prisma";
import { reactorKey, tally } from "@/lib/forum/reactions";
import { OPEN_PROJECTS } from "@/lib/open-projects";
import { publicTeams } from "@/lib/partner-list";
import { VOTE, voteTarget, type Votes, type VotesById } from "@/lib/project-votes";
import { WorldError } from "@/lib/world/errors";

const PREFIX = voteTarget("");
/** The projects that are here without a row in the database. */
const OPEN = new Set(OPEN_PROJECTS.map((p) => p.id));
const TEAM = "team-";
/** An organisation's project is here once the organisation is public. Until then it has no votes and takes none. */
const teamIsHere = async (id: string) => (await publicTeams()).includes(id.slice(TEAM.length));

const votesOn = (target: string | { startsWith: string }) => prisma.reaction.findMany({ where: { target, emoji: VOTE }, select: { target: true, emoji: true, who: true } });

/** The votes on everything whose name starts the same, and which are the reader's own. Never who. */
export async function votesUnder(prefix: string, address?: string | null): Promise<VotesById> {
  const rows = await votesOn({ startsWith: prefix });
  return Object.fromEntries(Array.from(tally(rows, address), ([target, [up]]) => [target.slice(prefix.length), { count: up.count, mine: up.mine }]));
}

/** One vote for each account on each thing, and back again. */
export async function castVote(target: string, address: string, on: boolean): Promise<Votes> {
  const key = { target, emoji: VOTE, who: reactorKey(target, address) };
  if (on) await prisma.reaction.upsert({ where: { target_emoji_who: key }, create: key, update: {} });
  else await prisma.reaction.deleteMany({ where: key });
  const [up] = tally(await votesOn(target), address).get(target) ?? [];
  return { count: up?.count ?? 0, mine: up?.mine ?? false };
}

/** Every project's votes. */
export async function projectVotes(address?: string | null): Promise<VotesById> {
  const [votes, teams] = await Promise.all([votesUnder(PREFIX, address), publicTeams()]);
  return Object.fromEntries(Object.entries(votes).filter(([id]) => !id.startsWith(TEAM) || teams.includes(id.slice(TEAM.length))));
}

/** One vote for each project from each account, and none for your own. */
export async function voteForProject(user: { id: string; address: string }, id: string, on: boolean): Promise<Votes> {
  if (!OPEN.has(id) && !(id.startsWith(TEAM) && (await teamIsHere(id)))) {
    const ours = /^[0-9a-f]{24}$/i.test(id) ? await prisma.builderProject.findUnique({ where: { id }, select: { ownerId: true } }) : null;
    if (!ours) throw new WorldError("No such project.", 404);
    if (ours.ownerId === user.id) throw new WorldError("You cannot vote for your own project.", 403);
  }
  return castVote(voteTarget(id), user.address, on);
}

/** A project that goes takes its votes with it. */
export const forgetVotes = (id: string) => prisma.reaction.deleteMany({ where: { target: voteTarget(id) } });
