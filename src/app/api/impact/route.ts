import { NextRequest } from "next/server";
import { enter, EnterBody, listEntries, voteView } from "@/lib/impact-entries";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requireWorldUser, sessionUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Every project whose proof holds, and how many people have voted. */
export const GET = handle(async (req: NextRequest) => {
  const viewer = await sessionUser(req);
  const [entries, vote] = await Promise.all([
    listEntries(viewer),
    // Without the encryption key there is no vote, but the projects still show.
    voteView(viewer).catch((error) => (console.error("Tournament votes not read", error), null)),
  ]);
  return ok({ entries, vote }, noStore);
});

export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  return ok({ entry: await enter(user, await parseBody(req, EnterBody)) }, { status: 201, ...noStore });
});
