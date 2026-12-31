import { prisma } from "@/lib/prisma";
import { hmacHex } from "@/lib/world/crypto";
import { FEELS, pulseDay, scoreOf, type PulseView } from "@/lib/pulse";

const DAY = 86_400_000;
const WEEK = 7;

/** Stored in place of the account, and different every day, so nobody's days can be lined up. */
export const pulseKey = (day: string, address: string) => hmacHex("pulse", day, address.toLowerCase());

/** Today's totals, and what the reader said. Never who said what. */
export async function readPulse(address?: string | null, now = new Date()): Promise<PulseView> {
  const today = pulseDay(now);
  const since = pulseDay(new Date(now.getTime() - WEEK * DAY));
  const [rows, own] = await Promise.all([
    prisma.pulseVote.groupBy({ by: ["day", "feel"], where: { day: { gte: since, lte: today } }, _count: { _all: true } }),
    address ? prisma.pulseVote.findUnique({ where: { day_who: { day: today, who: pulseKey(today, address) } }, select: { feel: true } }) : null,
  ]);
  const on = (day: string) => FEELS.map((_, feel) => rows.find((r) => r.day === day && r.feel === feel)?._count._all ?? 0);
  const counts = on(today);
  const last = rows.map((r) => r.day).filter((d) => d < today).sort().pop();
  return {
    score: scoreOf(counts),
    people: counts.reduce((sum, n) => sum + n, 0),
    mine: own?.feel ?? null,
    before: last ? { day: last, score: scoreOf(on(last))! } : null,
  };
}

/** One answer a day from each account. Saying it again changes it. */
export async function givePulse(address: string, feel: number, now = new Date()) {
  const day = pulseDay(now);
  const who = pulseKey(day, address);
  await prisma.pulseVote.upsert({ where: { day_who: { day, who } }, create: { day, who, feel }, update: { feel } });
}
