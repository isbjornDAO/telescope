import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { forumDb, newId } from "./fake-db";

const db = forumDb();
const told = jest.fn<any>(async () => {});

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
jest.mock("@/lib/discord/notify", () => ({ notifyNewThread: told, notifyNewReply: told }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-chat-tests-only";
process.env.WORLD_ADMIN_ADDRESSES = "0x00000000000000000000000000000000000000cc";

import { setSession } from "@/lib/world/session";
import { DELETE as remove } from "@/app/api/chat/[id]/route";
import { GET as read, POST as say } from "@/app/api/chat/route";

const ANA = "0x00000000000000000000000000000000000000aa";
const BEN = "0x00000000000000000000000000000000000000bb";
const ADMIN = "0x00000000000000000000000000000000000000cc";
const HOUR = 3_600_000;

function as(address: string | null, room: string | null = "guide", body?: object) {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  const url = `http://localhost/api/chat${room === null ? "" : `?room=${room}`}`;
  return new NextRequest(url, body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
}

const message = (ago: number, fields: object = {}) => {
  const id = newId();
  db.chatMessage.rows.push({ id, room: "guide", address: ANA, text: `said ${ago}`, anonymous: true, removed: false, createdAt: new Date(Date.now() - ago), ...fields });
  return id;
};
const lines = async (room = "guide", reader: string | null = null) => (await (await read(as(reader, room))).json()).messages as any[];
const take = (who: string | null, id: string) => remove(as(who), { params: { id } });

function event(fields: object = {}) {
  const id = newId();
  db.liveEvent.rows.push({ id, cancelled: false, ...fields });
  return `event:${id}`;
}

beforeEach(() => {
  for (const t of ["chatMessage", "liveEvent", "user"] as const) db[t].rows.length = 0;
  const person = { username: null, discordId: null, level: 3, xp: 5, coins: 5 };
  db.user.rows.push({ ...person, id: "u1", address: ANA, handle: "ana", verifiedTeam: "ember" }, { ...person, id: "u2", address: BEN, handle: "ben" }, { ...person, id: "u3", address: ADMIN, handle: "mod" });
  jest.clearAllMocks();
});

describe("what everyone sees", () => {
  it("keeps an anonymous writer's address, name and team on the server", async () => {
    message(9000);
    message(8000, { anonymous: false });
    const [hidden, signed] = await lines();
    expect(hidden.author).toEqual({ name: "Anonymous", address: null, avatar: null, verified: null });
    expect(JSON.stringify(hidden).toLowerCase()).not.toMatch(/ana"|ember|0x0/);
    expect(signed.author).toMatchObject({ name: "ana", address: ANA, verified: { team: "ember" } });
    expect(hidden.seed).not.toBe(signed.seed);
  });

  it("is the same for every reader, and can be cached", async () => {
    message(9000);
    const seen = await lines();
    expect(await lines("guide", ANA)).toEqual(seen);
    expect(await lines("guide", ADMIN)).toEqual(seen);
    expect(Object.keys(seen[0]).sort()).toEqual(["author", "createdAt", "id", "seed", "text"]);
    expect((await read(as(ANA))).headers.get("cache-control")).toBe("public, s-maxage=2, stale-while-revalidate=5");
  });

  it("gives one anonymous person one seed in a room and another in the next", async () => {
    const room = event();
    message(9000);
    message(8000);
    message(7000, { address: BEN });
    message(6000, { room });
    const [a, b, ben] = await lines();
    expect(a.seed).toBe(b.seed);
    expect(ben.seed).not.toBe(a.seed);
    expect((await lines(room))[0].seed).not.toBe(a.seed);
  });

  it("shows the newest 60 of the last day, oldest first", async () => {
    for (let i = 1; i <= 65; i++) message(i * 1000);
    message(25 * HOUR, { text: "yesterday" });
    const seen = (await lines()).map((l) => l.text);
    expect(seen).toHaveLength(60);
    expect(seen[0]).toBe("said 60000");
    expect(seen[59]).toBe("said 1000");
  });
});

describe("rooms", () => {
  it("are the guide and events that are on", async () => {
    const cancelled = event({ cancelled: true });
    for (const room of [null, "", "lobby", "event:", "event:nope", `event:${"f".repeat(24)}`, cancelled]) {
      expect((await read(as(null, room))).status).toBe(404);
      expect((await say(as(BEN, room, { text: "hello" }))).status).toBe(404);
    }
    expect(db.chatMessage.rows).toHaveLength(0);
  });

  it("keep their conversations apart", async () => {
    const room = event();
    expect((await say(as(BEN, room, { text: "hello" }))).status).toBe(201);
    expect(await lines(room)).toHaveLength(1);
    expect(await lines()).toHaveLength(0);
  });
});

describe("saying something", () => {
  it("needs a signed-in person", async () => {
    expect((await say(as(null, "guide", { text: "hello" }))).status).toBe(401);
    expect(db.chatMessage.rows).toHaveLength(0);
  });

  it("is anonymous unless they say otherwise, and changes nothing else", async () => {
    const res = await say(as(ANA, "guide", { text: "  hello  " }));
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { message: line } = await res.json();
    expect(line).toMatchObject({ text: "hello", author: { name: "Anonymous", address: null } });
    expect(await lines()).toEqual([line]);
    expect(db.user.rows[0]).toMatchObject({ xp: 5, coins: 5 });
    expect(told).not.toHaveBeenCalled();
  });

  it("takes 1 to 300 characters", async () => {
    expect((await say(as(ANA, "guide", { text: "   " }))).status).toBe(422);
    expect((await say(as(ANA, "guide", { text: "a".repeat(301) }))).status).toBe(422);
    expect((await say(as(ANA, "guide", { text: "a".repeat(300) }))).status).toBe(201);
  });

  it("waits two seconds between messages, in any room", async () => {
    message(1000, { room: event(), removed: true });
    const res = await say(as(ANA, "guide", { text: "again" }));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/^That was quick/);
    expect((await say(as(BEN, "guide", { text: "me too" }))).status).toBe(201);
    db.chatMessage.rows[0].createdAt = new Date(Date.now() - 2100);
    expect((await say(as(ANA, "guide", { text: "again" }))).status).toBe(201);
  });

  it("stops at 20 in five minutes", async () => {
    for (let i = 1; i <= 19; i++) message(i * 10_000);
    const last = message(299_000);
    expect((await say(as(ANA, "guide", { text: "one more" }))).status).toBe(429);
    db.chatMessage.rows.find((r) => r.id === last)!.createdAt = new Date(Date.now() - 301_000);
    expect((await say(as(ANA, "guide", { text: "one more" }))).status).toBe(201);
  });

  it("clears out what is older than a week", async () => {
    const old = message(7 * 24 * HOUR + 1000);
    const kept = message(6 * 24 * HOUR);
    await say(as(BEN, "guide", { text: "hello" }));
    const ids = db.chatMessage.rows.map((r) => r.id);
    expect(ids).not.toContain(old);
    expect(ids).toContain(kept);
  });
});

describe("removing", () => {
  it("is for the writer or an admin", async () => {
    const [first, second] = [message(9000), message(8000)];
    expect((await take(ANA, first)).status).toBe(200);
    expect((await lines()).map((l) => l.id)).toEqual([second]);
    expect((await take(ADMIN, second)).status).toBe(200);
    expect(await lines()).toEqual([]);
    expect(db.chatMessage.rows.every((r) => r.removed)).toBe(true);
  });

  it("tells everyone else the same as for a message that is not there", async () => {
    const id = message(9000);
    const answers = await Promise.all([take(BEN, id), take(BEN, newId()), take(BEN, "nope")].map(async (r) => [(await r).status, await (await r).json()]));
    expect(answers[0][0]).toBe(404);
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
    expect((await take(null, id)).status).toBe(401);
    expect(await lines()).toHaveLength(1);
  });
});
