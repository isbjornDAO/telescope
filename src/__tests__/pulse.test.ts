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
import { FEELS, feelOf, pulseDay, scoreOf, withMine } from "@/lib/pulse";
import { LAST_KNOWN, co2From, heatFrom, iceFrom, measured, powerFrom } from "@/lib/vitals";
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
    expect(LAST_KNOWN).toHaveLength(4);
    for (const v of LAST_KNOWN) expect([v.by, Number.isNaN(Date.parse(v.at)), new URL(v.url).protocol]).toEqual([expect.stringMatching(/\w/), false, "https:"]);
  });
});

describe("the numbers under the pulse", () => {
  it("reads the whole Earth from Copernicus: the last day, and the year so far", () => {
    const csv = "# notes\ndate,2t,clim,ano,status\n2025-12-31,13.1,12.5,0.60,FINAL\n2026-01-01,13.2,12.5,0.70,FINAL\n2026-01-02,13.4,12.5,0.90,PRELIMINARY\n";
    expect(heatFrom(csv)).toMatchObject({ value: "13.4", change: "0.9 °C above usual", at: "2026-01-02", good: false, year: "2026 so far: 0.8 °C hotter than usual" });
  });

  it("sets the ice beside the same day from 1991 to 2020, and skips days without a reading", () => {
    const csv = "Year, Month, Day, Extent, Missing, Source\nYYYY, MM, DD, 10^6 sq km\n1985,01,02,20.0,0,x\n1991,01,02,14.0,0,x\n2020,01,02,12.0,0,x\n2026,01,02,11.7,0,x\n2026,01,03,-9999,0,x\n";
    expect(iceFrom(csv)).toMatchObject({ value: "11.7", change: "10% below usual", at: "2026-01-02", up: false, good: false });
  });

  it("takes a week of carbon dioxide, beside the same week a year before", () => {
    const line = (day: string, ppm: number) => `${day.split("-").join(",")},0,${ppm}`;
    expect(co2From(["# notes", line("2025-12-30", 426), line("2025-12-31", 428), line("2026-12-30", 429), line("2026-12-31", 431)].join("\n"))).toMatchObject({ value: "430.0", change: "3.0 more than a year ago", at: "2026-12-31" });
  });

  it("adds wind and sun for the half hour now", () => {
    const mix = [{ fuel: "wind", perc: 40.2 }, { fuel: "solar", perc: 1.1 }, { fuel: "gas", perc: 20 }];
    expect(powerFrom({ data: { from: "2026-12-31T10:00Z", to: "2026-12-31T10:30Z", generationmix: mix } })).toMatchObject({ value: "41", change: "gas is 20%" });
  });

  it("makes up nothing from a file it cannot read", () => {
    for (const read of [heatFrom, iceFrom, co2From]) expect(() => read("<html>Sorry</html>")).toThrow();
    expect(() => powerFrom({ data: { from: "", to: "", generationmix: [] } })).toThrow();
  });

  it("says when, as exactly as the number is", () => {
    const now = Date.parse("2026-12-31T11:00Z");
    expect(["2026-12-31T10:30:00.000Z", "2026-12-30", "2026-11", "2025"].map((at) => measured(at, now))).toEqual(["Now", "30 Dec", "Nov 2026", "2025"]);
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
