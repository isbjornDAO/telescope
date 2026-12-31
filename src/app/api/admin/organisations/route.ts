import { NextRequest } from "next/server";
import { Change, changePartner, partnerRows } from "@/lib/partner-list";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { requirePlatformAdmin } from "@/lib/world/session";

// Never executed at build time: this route touches the database.
export const dynamic = "force-dynamic";

/** Every organisation, whether it agreed, and what an admin wrote down about it. Admins only. */
export const GET = handle(async (req: NextRequest) => {
  await requirePlatformAdmin(req);
  return ok({ organisations: await partnerRows() }, noStore);
});

/** Switch one on or off, or write down what they answered. */
export const PATCH = handle(async (req: NextRequest) => {
  const admin = await requirePlatformAdmin(req);
  return ok({ organisation: await changePartner(admin, await parseBody(req, Change)) }, noStore);
});
