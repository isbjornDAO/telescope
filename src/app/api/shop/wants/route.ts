import { NextRequest } from "next/server";
import { z } from "zod";
import { merchWants, wantMerch } from "@/lib/merch-db";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { pace } from "@/lib/world/pace";
import { requireWorldUser, sessionUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** How many people want each piece of merch, and which you do. */
export const GET = handle(async (req: NextRequest) => ok({ votes: await merchWants((await sessionUser(req))?.address) }, noStore));

const Body = z.object({ id: z.string().min(1).max(40), on: z.boolean() });

/** Say you want one, or take it back. Nothing is ordered or paid. Answers with the new count. */
export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  const { id, on } = await parseBody(req, Body);
  if (on) await pace(user, "reactions");
  return ok(await wantMerch(user.address, id, on), noStore);
});
