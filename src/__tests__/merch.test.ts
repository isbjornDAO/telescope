import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { existsSync } from "fs";
import { join } from "path";
import { NextRequest, NextResponse } from "next/server";
import { forumDb } from "./fake-db";

const db = forumDb();
jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-merch-tests-only";

import { GET as read, POST as send } from "@/app/api/shop/wants/route";
import { GET as projectVotes } from "@/app/api/world/builder-projects/votes/route";
import { CONSERVATIONISTS } from "@/lib/conservationists";
import { MERCH, merchTarget, plannedPrice, towards } from "@/lib/merch";
import { setSession } from "@/lib/world/session";

const ANA = "0x00000000000000000000000000000000000000aa";
const BEN = "0x00000000000000000000000000000000000000bb";

function as(address: string | null, body?: object) {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest("http://localhost/api/shop/wants", body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
}
const want = (who: string | null, id: string, on = true) => send(as(who, { id, on }));
const wants = async (who: string | null) => (await (await read(as(who))).json()).votes;

beforeEach(() => {
  process.env.DATABASE_URL = "mongodb://test";
  for (const t of ["reaction", "user", "builderProject", "partner"] as const) db[t].rows.length = 0;
  for (const address of [ANA, BEN]) db.user.rows.push({ id: address, address, handle: address.slice(-2), coins: 500, crewMemberships: [] });
});

describe("wanting merch", () => {
  it("counts each account once, takes it back, and never keeps who", async () => {
    expect(await (await want(ANA, "tee")).json()).toEqual({ count: 1, mine: true });
    await want(ANA, "tee");
    await want(BEN, "tee");
    await want(BEN, "plush");
    expect(await wants(ANA)).toEqual({ tee: { count: 2, mine: true }, plush: { count: 1, mine: false } });
    for (const address of [ANA, BEN]) expect(JSON.stringify(db.reaction.rows)).not.toContain(address.slice(2));
    expect(await (await want(ANA, "tee", false)).json()).toEqual({ count: 1, mine: false });
  });

  it("needs somebody signed in, and something that is in the shop", async () => {
    expect((await want(null, "tee")).status).toBe(401);
    expect((await want(ANA, "yacht")).status).toBe(404);
    expect(db.reaction.rows).toEqual([]);
  });

  it("stays apart from votes for projects, and spends no coins", async () => {
    await want(ANA, "hoodie");
    expect(await (await projectVotes(as(ANA))).json()).toEqual({ votes: {} });
    expect(db.reaction.rows.map((r) => r.target)).toEqual([merchTarget("hoodie")]);
    expect(db.user.rows.map((u) => u.coins)).toEqual([500, 500]);
  });
});

describe("what the shop shows", () => {
  it("has a picture for every design, and no coin price without a planned price", () => {
    for (const m of MERCH) {
      expect(existsSync(join(process.cwd(), "public", m.picture))).toBe(true);
      expect(m.coins === null).toBe(m.nzd === null);
    }
    expect(plannedPrice({ nzd: null })).toBe("Price to come");
  });

  it("shows how far coins go, and never past the end", () => {
    expect([towards(null, 30), towards(15, 30), towards(900, 30)]).toEqual([0, 50, 100]);
  });

  it("only sends people to secure addresses", () => {
    for (const { shop } of CONSERVATIONISTS) expect(new URL(shop).protocol).toBe("https:");
  });
});
