import { NextRequest } from "next/server";
import { cancelEvent, changeEvent, EventBody, requireHost } from "@/lib/forum/events";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

interface Where { params: { id: string } }

export const PUT = handle(async (req: NextRequest, { params }: Where) => {
  const host = await requireHost(req);
  return ok({ event: await changeEvent(host, params.id, await parseBody(req, EventBody)) }, noStore);
});

export const DELETE = handle(async (req: NextRequest, { params }: Where) => {
  await cancelEvent(await requireHost(req), params.id);
  return ok({ cancelled: true }, noStore);
});
