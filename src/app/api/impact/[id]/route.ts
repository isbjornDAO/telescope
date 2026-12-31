import { NextRequest } from "next/server";
import { CheckBody, checkEntry, update, UpdateBody, withdraw } from "@/lib/impact-entries";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requirePlatformAdmin, requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

interface Where { params: { id: string } }

export const POST = handle(async (req: NextRequest, { params }: Where) => {
  const user = await requireWorldUser(req);
  return ok({ entry: await update(user, params.id, await parseBody(req, UpdateBody)) }, noStore);
});

/** Does the proof hold? Admins only. */
export const PATCH = handle(async (req: NextRequest, { params }: Where) => {
  const admin = await requirePlatformAdmin(req);
  return ok({ entry: await checkEntry(admin, params.id, await parseBody(req, CheckBody)) }, noStore);
});

export const DELETE = handle(async (req: NextRequest, { params }: Where) => {
  await withdraw(await requireWorldUser(req), params.id);
  return ok({ withdrawn: true }, noStore);
});
