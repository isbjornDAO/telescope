import { NextRequest } from "next/server";
import { vote, VoteBody } from "@/lib/impact-entries";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Vote for your favourite, or change your mind. */
export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  return ok(await vote(user, await parseBody(req, VoteBody)), noStore);
});
