import { settle } from "@/lib/market/market";
import { fresh, sent } from "../http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Somebody says a payment went through. The receipt on the chain says what it did. */
export const POST = fresh(async (req) => {
  await settle(await sent(req, 1_000));
  return { ok: true };
});
