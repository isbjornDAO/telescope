import { NextRequest } from "next/server";
import { addEvent, EventBody, listEvents, requireHost } from "@/lib/forum/events";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Live events on Telescope. The same for everyone. */
export const GET = handle(async () => ok({ events: await listEvents() }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }));

export const POST = handle(async (req: NextRequest) => {
  const host = await requireHost(req);
  return ok({ event: await addEvent(host, await parseBody(req, EventBody)) }, { status: 201, ...noStore });
});
