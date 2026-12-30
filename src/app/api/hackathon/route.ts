import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";
import { requirePlatformAdmin } from "@/lib/world/session";
import { HACKATHON, hackathonStage, kindsFor, signupSchema } from "@/lib/hackathon";

export const dynamic = "force-dynamic";

/** Open form, so cap how much a script can write in an hour. */
const MAX_PER_HOUR = 200;

/** Join, sponsor, help or submit a project. No wallet and no account. */
export const POST = handle(async (req: NextRequest) => {
  const { website, ...data } = await parseBody(req, signupSchema);
  if (website) return ok({ ok: true }, { status: 201 });
  if (!kindsFor(hackathonStage(HACKATHON)).includes(data.kind)) {
    throw new WorldError("That is not open right now.", 409);
  }
  const recent = await prisma.hackathonSignup.count({
    where: { createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= MAX_PER_HOUR) throw new WorldError("Too many sign-ups right now. Try again in an hour.", 429);
  await prisma.hackathonSignup.create({ data });
  return ok({ ok: true }, { status: 201 });
});

/** Everyone who signed up, emails included. Admins only. */
export const GET = handle(async (req: NextRequest) => {
  await requirePlatformAdmin(req);
  const signups = await prisma.hackathonSignup.findMany({ orderBy: { createdAt: "desc" } });
  return ok(signups, noStore);
});
