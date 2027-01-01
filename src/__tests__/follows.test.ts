import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { forumDb, newId } from "./fake-db";

const db = forumDb();
jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-follow-tests-only";

import { GET as feed } from "@/app/api/forum/feed/route";
import { GET as read, POST as send } from "@/app/api/forum/follows/route";
import { setSession } from "@/lib/world/session";

const ANA = "0x00000000000000000000000000000000000000aa";
const BEN = "0x00000000000000000000000000000000000000Bb";
const NOBODY = "0x00000000000000000000000000000000000000cc";

function as(address: string | null, path = "/api/forum/follows", body?: object) {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest(`http://localhost${path}`, body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
}
const follow = async (who: string | null, ids: string[], on = true) => send(as(who, undefined, { ids, on }));
const mine = async (who: string | null) => (await (await read(as(who))).json()).following;
const count = async (id: string) => (await (await read(as(null, `/api/forum/follows?of=${id}`))).json()).followers;

beforeEach(() => {
  process.env.DATABASE_URL = "mongodb://test";
  process.env.VERCEL_ENV = "production";
  for (const t of ["follow", "user", "board", "thread", "post", "reaction", "partner"] as const) db[t].rows.length = 0;
  for (const address of [ANA, BEN]) db.user.rows.push({ id: address, address, handle: address.slice(-2).toLowerCase(), crewMemberships: [] });
  db.board.rows.push({ id: "b1", name: "energy", title: "Energy", audience: null });
});
afterEach(() => void delete process.env.VERCEL_ENV);

describe("following", () => {
  it("counts for everybody and tells nobody who", async () => {
    await follow(ANA, [BEN]);
    await follow(ANA, [BEN.toLowerCase()]);
    expect(await count(BEN)).toBe(1);
    expect(await mine(ANA)).toEqual([BEN.toLowerCase()]);
    expect(await mine(BEN)).toEqual([]);
    expect(await mine(null)).toEqual([]);
    expect(JSON.stringify(db.follow.rows.map((r) => r.who))).not.toContain(ANA.slice(2));
    await follow(ANA, [BEN], false);
    expect(await count(BEN)).toBe(0);
  });

  it("needs somebody signed in, and passes over yourself and whoever is not here", async () => {
    expect((await follow(null, [BEN])).status).toBe(401);
    expect(await (await follow(ANA, [ANA, NOBODY, "ember", "nonsense", "map"])).json()).toEqual({ following: ["map"] });
    db.partner.rows.push({ team: "ember", public: true, status: "yes" });
    expect(await (await follow(ANA, ["ember"])).json()).toEqual({ following: ["map", "ember"] });
  });

  it("shows what they post under their name, and never an anonymous post of theirs", async () => {
    const post = (comment: string, anonymous: boolean, minute: number) => {
      const [id, at] = [newId(), new Date(2026, 11, 30, 10, minute)];
      db.thread.rows.push({ id, boardId: "b1", subject: null, ownerAddress: BEN, about: null, kind: null, deleted: false, bumpedAt: at, createdAt: at, replyCount: 0, pinnedAt: null, audience: null });
      db.post.rows.push({ id: newId(), threadId: id, comment, anonymous, isOp: !anonymous, walletAddress: BEN, posterId: "p", createdAt: at, removed: null, audience: null, imageHash: null, replyTo: null });
    };
    post("signed words", false, 1);
    post("secret words", true, 2);
    const following = async (people: string) => JSON.stringify((await (await feed(as(ANA, `/api/forum/feed?teams=&people=${people}`))).json()).items);
    expect(await following(BEN.toLowerCase())).toContain("signed words");
    expect(await following(BEN.toLowerCase())).not.toContain("secret words");
    expect(await following(NOBODY)).toBe("[]");
    expect(await following("everyone")).toBe("[]");
  });
});
