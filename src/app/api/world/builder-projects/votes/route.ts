import { NextRequest } from "next/server";
import { z } from "zod";
import { projectVotes, voteForProject } from "@/lib/project-votes-db";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { pace } from "@/lib/world/pace";
import { requireWorldUser, sessionUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** How many votes each project has, and which are yours. */
export const GET = handle(async (req: NextRequest) => ok({ votes: await projectVotes((await sessionUser(req))?.address) }, noStore));

const Body = z.object({ id: z.string().min(1).max(80), on: z.boolean() });

/** Vote for a project, or take the vote back. Answers with its new count. */
export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  const { id, on } = await parseBody(req, Body);
  if (on) await pace(user, "reactions");
  return ok(await voteForProject(user, id, on), noStore);
});
