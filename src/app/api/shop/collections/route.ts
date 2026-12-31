import { NextRequest } from "next/server";
import { z } from "zod";
import { LINE_MOST, NAME_MOST, PIECES } from "@/lib/collections";
import { collectionsFor, makeCollection } from "@/lib/collections/store";
import { acceptedAttachment, isVideoUrl } from "@/lib/storage/media";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requireWorldUser } from "@/lib/world/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: NextRequest) => ok({ collections: await collectionsFor(req) }, noStore));

/** A picture somebody put in our own storage. Anything else on the web is refused. */
const picture = z.string().transform((url, ctx) => {
  const kept = acceptedAttachment(url, process.env.R2_PUBLIC_URL);
  if (kept.ok && !isVideoUrl(kept.url)) return kept.url;
  ctx.addIssue({ code: "custom", message: "That picture did not come through. Add it again." });
  return z.NEVER;
});
const words = (least: number, most: number) => z.string().trim().min(least).max(most);
const sent = z.object({
  projectId: z.string().regex(/^[a-f\d]{24}$/, "Pick your project."),
  name: words(2, NAME_MOST),
  line: words(2, LINE_MOST),
  cover: picture,
  pieces: z.array(z.object({ name: words(1, NAME_MOST), picture })).min(PIECES.least).max(PIECES.most),
});

/** A project sends in a collection. An admin looks at it before others see it. */
export const POST = handle(async (req: NextRequest) => ok(await makeCollection(await requireWorldUser(req), await parseBody(req, sent)), { status: 201 }));
