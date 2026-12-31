import { NextRequest } from "next/server";
import { z } from "zod";
import { examplesAllowed, orExamples } from "@/lib/forum/examples";
import { givePulse, readPulse } from "@/lib/forum/pulse";
import { FEELS, type PulseView } from "@/lib/pulse";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requireWorldUser } from "@/lib/world/session";
import { viewerFromRequest } from "@/lib/world/viewer";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

const EXAMPLE: PulseView = { score: 61, people: 148, mine: null, before: { day: "", score: 57 }, example: true };

export const GET = handle(async (req: NextRequest) => {
  const pulse = await orExamples(
    async () => readPulse((await viewerFromRequest(req)).address),
    () => EXAMPLE
  );
  return ok(examplesAllowed() && pulse.score === null && !pulse.before ? EXAMPLE : pulse, noStore);
});

const Give = z.object({ feel: z.number().int().min(0).max(FEELS.length - 1) });

/** Say how you feel about the climate today. */
export const POST = handle(async (req: NextRequest) => {
  const { address } = await requireWorldUser(req);
  await givePulse(address, (await parseBody(req, Give)).feel);
  return ok(await readPulse(address), noStore);
});
