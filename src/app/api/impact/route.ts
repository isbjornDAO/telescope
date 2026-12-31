import { NextRequest } from "next/server";
import { enter, EnterBody, listEntries } from "@/lib/impact-entries";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Every project in the tournament, with its number and its proof. */
export const GET = handle(async () => ok({ entries: await listEntries() }, noStore));

export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  return ok({ entry: await enter(user, await parseBody(req, EnterBody)) }, { status: 201, ...noStore });
});
