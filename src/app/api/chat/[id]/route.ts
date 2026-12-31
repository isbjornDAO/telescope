import { NextRequest } from "next/server";
import { removeFromChat } from "@/lib/forum/chat";
import { handle, noStore, ok } from "@/lib/world/api";
import { requireWorldUser } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

export const DELETE = handle(async (req: NextRequest, { params }: { params: { id: string } }) => {
  await removeFromChat(await requireWorldUser(req), params.id);
  return ok({ removed: true }, noStore);
});
