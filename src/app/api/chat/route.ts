import { NextRequest } from "next/server";
import { ChatBody, readChat, sayInChat } from "@/lib/forum/chat";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const roomIn = (req: NextRequest) => req.nextUrl.searchParams.get("room");

/** What people are saying in one room. The same for everyone. */
export const GET = handle(async (req: NextRequest) =>
  ok({ messages: await readChat(roomIn(req)) }, { headers: { "Cache-Control": "public, s-maxage=2, stale-while-revalidate=5" } })
);

export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  return ok({ message: await sayInChat(user, roomIn(req), await parseBody(req, ChatBody)) }, { status: 201, ...noStore });
});
