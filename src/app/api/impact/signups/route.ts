import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { SignupBody } from "@/lib/tournament-signups";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";
import { requirePlatformAdmin } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Open form, so there is a cap on how much a script can write in an hour. */
const MAX_PER_HOUR = 200;

/** Sponsor, judge, host, or hear when it starts. No account. */
export const POST = handle(async (req: NextRequest) => {
  const { website, ...data } = await parseBody(req, SignupBody);
  if (website) return ok({ ok: true }, { status: 201 });
  const recent = await prisma.tournamentSignup.count({ where: { createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
  if (recent >= MAX_PER_HOUR) throw new WorldError("Too many sign-ups right now. Try again in an hour.", 429);
  await prisma.tournamentSignup.create({ data });
  return ok({ ok: true }, { status: 201 });
});

/** Everyone who signed up, emails included. Admins only. */
export const GET = handle(async (req: NextRequest) => {
  await requirePlatformAdmin(req);
  return ok(await prisma.tournamentSignup.findMany({ orderBy: { createdAt: "desc" } }), noStore);
});
