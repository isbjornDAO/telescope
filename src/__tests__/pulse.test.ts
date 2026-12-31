import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { forumDb } from "./fake-db";

const db = forumDb();
jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-pulse-tests-only";

import { GET as read, POST as give } from "@/app/api/pulse/route";
import { givePulse } from "@/lib/forum/pulse";
import { heat, topFirst } from "@/lib/forum/top";
import type { StreamItem } from "@/lib/forum/types";
import { FEELS, VITALS, feelOf, pulseDay, scoreOf, withMine } from "@/lib/pulse";
import { setSession } from "@/lib/world/session";

const ANA = "0x00000000000000000000000000000000000000aa";
const BEN = "0x00000000000000000000000000000000000000bb";
const DAY = 86_400_000;

function as(address: string | null, body?: object) {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest("http://localhost/api/pulse", body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
}
const say = (who: string | null, feel: unknown) => give(as(who, { feel }));
const look = async (who: string | null = null) => (await read(as(who))).json();

beforeEach(() => {
  process.env.DATABASE_URL = "mongodb://test";
  process.env.VERCEL_ENV = "production";
  db.pulseVote.rows.length = 0;
  db.user.rows.length = 0;
  for (const address of [ANA, BEN]) db.user.rows.push({ id: address, address, handle: address.slice(-2), crewMemberships: [] });
});
afterEach(() => void delete process.env.VERCEL_ENV);

describe("the climate pulse", () => {
  it("is empty until somebody answers, and never made up on the live site", async () => {
    expect(await look()).toEqual({ score: null, people: 0, mine: null, before: null });
  });

  it("counts one answer a day from each account, and lets them change it", async () => {
    expect(await (await say(ANA, 4)).json()).toMatchObject({ score: 100, people: 1, mine: 4 });
    expect(await (await say(ANA, 0)).json()).toMatchObject({ score: 0, people: 1, mine: 0 });
    expect(await (await say(BEN, 4)).json()).toMatchObject({ score: 50, people: 2, mine: 4 });
    expect(await look()).toMatchObject({ score: 50, people: 2, mine: null });
  });

  it("needs somebody signed in, and one of the five answers", async () => {
    expect((await say(null, 3)).status).toBe(401);
    for (const wrong of [-1, 5, 2.5, "4", undefined]) expect((await say(ANA, wrong)).status).toBe(422);
    expect(db.pulseVote.rows).toHaveLength(0);
  });

  it("keeps no account, and two days from one person do not look alike", async () => {
    const yesterday = new Date(Date.now() - DAY);
    await givePulse(ANA, 3, yesterday);
    await say(ANA, 1);
    const [then, now] = db.pulseVote.rows;
    expect(JSON.stringify(db.pulseVote.rows)).not.toContain(ANA.slice(2));
    expect(now.who).not.toBe(then.who);
    expect(await look(ANA)).toMatchObject({ score: 25, mine: 1, before: { day: pulseDay(yesterday), score: 75 } });
  });

  it("puts every score in the right part of the dial", () => {
    expect([0, 19, 20, 59, 60, 80, 100].map((n) => FEELS.indexOf(feelOf(n)))).toEqual([0, 0, 1, 2, 3, 4, 4]);
    expect(scoreOf([0, 0, 0, 0, 0])).toBeNull();
    expect(withMine({ score: 50, people: 1, mine: null, before: null }, 4)).toMatchObject({ score: 75, people: 2, mine: 4 });
    expect(withMine({ score: 75, people: 2, mine: 4, before: null }, 0)).toMatchObject({ score: 25, people: 2, mine: 0 });
  });

  it("names who measured each number, when, and where to read it", () => {
    for (const v of VITALS) expect([v.by, v.when, new URL(v.url).protocol]).toEqual([expect.stringMatching(/\w/), expect.stringMatching(/20\d\d$/), "https:"]);
  });
});

describe("Top", () => {
  const now = Date.UTC(2026, 11, 31);
  const post = (id: string, hours: number, posts = 1, reacted = 0) =>
    ({ type: "thread", id, at: new Date(now - hours * 3_600_000).toISOString(), posts, reactions: [], first: { reactions: reacted ? [{ emoji: "x", count: reacted, mine: false }] : [] } }) as unknown as StreamItem;

  it("puts the liveliest first, a brand new post on top, and loses none", () => {
    const items = [post("quiet", 1), post("busy", 5, 9, 20), post("old and busy", 24 * 20, 9, 20), post("mine", 0.01)];
    expect(topFirst(items, now).map((i) => i.type === "thread" && i.id)).toEqual(["mine", "busy", "quiet", "old and busy"]);
    expect(heat(items[1], now)).toBeGreaterThan(heat(items[2], now));
  });

  it("never leads with a post its author deleted", () => {
    const gone = { ...post("gone", 0.01, 9, 20), first: null, gone: "Deleted by its author." } as StreamItem;
    expect(topFirst([gone, post("old", 24 * 20)], now).map((i) => i.type === "thread" && i.id)).toEqual(["old", "gone"]);
  });
});
