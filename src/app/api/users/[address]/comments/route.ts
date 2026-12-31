import { NextRequest } from "next/server";
import { orExamples } from "@/lib/forum/examples";
import { commentsBy } from "@/lib/forum/person";
import { handle, noStore, ok } from "@/lib/world/api";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** What one person said in reply, under their own name. `before` is the `next` of the page above it. */
export const GET = handle(async (req: NextRequest, { params }: { params: { address: string } }) => {
  const before = new Date(req.nextUrl.searchParams.get("before") ?? "");
  const page = await orExamples(
    async () => commentsBy({ by: params.address, viewer: await viewerFromRequest(req), before: Number.isNaN(before.getTime()) ? null : before }),
    () => ({ items: [], next: null })
  );
  return ok(page, noStore);
});
