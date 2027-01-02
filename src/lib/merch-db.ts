import { MERCH, merchTarget } from "@/lib/merch";
import type { Votes, VotesById } from "@/lib/project-votes";
import { castVote, votesUnder } from "@/lib/project-votes-db";
import { WorldError } from "@/lib/world/errors";

const HERE = new Set(MERCH.map((m) => m.id));

/** How many people want each thing, and which the reader wants. Never who. */
export const merchWants = (address?: string | null): Promise<VotesById> => votesUnder(merchTarget(""), address);

/** Want it, or not any more. Once for each account. */
export async function wantMerch(address: string, id: string, on: boolean): Promise<Votes> {
  if (!HERE.has(id)) throw new WorldError("No such thing in the shop.", 404);
  return castVote(merchTarget(id), address, on);
}
