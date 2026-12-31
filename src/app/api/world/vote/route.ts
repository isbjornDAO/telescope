import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { QUESTION, resultOf } from "@/lib/vote";
import { handle, noStore, ok, parseBody } from "@/lib/world/api";
import { decryptJson, encryptJson, voterKey } from "@/lib/world/crypto";
import { WorldError } from "@/lib/world/errors";
import { requireWorldUser } from "@/lib/world/session";

export const dynamic = "force-dynamic";

/** Totals only. No ballot, and no list of who voted, ever leaves the server. */
export const GET = handle(async () => {
  const rows = await prisma.rankedBallot.findMany({ where: { questionId: QUESTION.id }, select: { voterKey: true, ciphertext: true } });
  // One vote per account, even if two saves raced each other.
  const byVoter = new Map(rows.map((r) => [r.voterKey, r.ciphertext]));
  return ok(resultOf(QUESTION, Array.from(byVoter.values(), (c) => decryptJson<string[]>(c)), new Date()), noStore);
});

const ids = QUESTION.options.map((o) => o.id);
const Body = z.object({
  question: z.literal(QUESTION.id),
  ranked: z
    .array(z.string())
    .min(1)
    .max(ids.length)
    .refine((r) => r.every((id) => ids.includes(id)) && new Set(r).size === r.length, "Rank each choice once."),
});

/** Cast or change your vote while the question is open. */
export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  const { ranked } = await parseBody(req, Body);
  if (new Date() >= new Date(QUESTION.closes)) throw new WorldError("This vote has closed.", 409);
  const key = { questionId: QUESTION.id, voterKey: voterKey(QUESTION.id, user.id) };
  const ciphertext = encryptJson(ranked);
  await prisma.rankedBallot.upsert({ where: { questionId_voterKey: key }, create: { ...key, ciphertext }, update: { ciphertext } });
  return ok({ saved: true }, noStore);
});
