import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { forumDb, newId } from "./fake-db";

const db = forumDb();

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
jest.mock("@/lib/discord/notify", () => ({ notifyNewThread: jest.fn(async () => {}), notifyNewReply: jest.fn(async () => {}) }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-partner-tests-only";

const ADMIN = "0x00000000000000000000000000000000000000cc";
const PLAIN = "0x00000000000000000000000000000000000000aa";
const EXPERT = "0x00000000000000000000000000000000000000bb";
process.env.WORLD_ADMIN_ADDRESSES = ADMIN;

import { EVERY_TEAM, OURS, standAfter, waitsForYes } from "@/lib/partners";
import { siteEntries } from "@/lib/search";
import { findStory } from "@/lib/stories";
import { setSession } from "@/lib/world/session";
import { GET as list, PATCH as change } from "@/app/api/admin/organisations/route";
import { GET as feed } from "@/app/api/forum/feed/route";
import { GET as about } from "@/app/api/forum/about/route";
import { GET as official } from "@/app/api/forum/official/route";
import { GET as talk } from "@/app/api/forum/trending/route";
import { POST as react } from "@/app/api/forum/reactions/route";
import { POST as start } from "@/app/api/forum/boards/[boardName]/threads/route";
import { GET as open } from "@/app/api/forum/threads/[threadId]/route";
import { GET as search } from "@/app/api/search/route";
import { GET as comments } from "@/app/api/users/[address]/comments/route";

const NEWS = "news:ember:singapore-and-the-electrotech-revolution";
const minute = (n: number) => new Date(Date.UTC(2026, 11, 30, 10, n));

function as(address: string | null, url = "http://localhost/api", body?: object, method = "POST") {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest(url, body ? { method, headers, body: JSON.stringify(body) } : { headers });
}

function thread(at: number, fields: object, says = `post ${at}`) {
  const id = newId();
  db.thread.rows.push({ id, boardId: "b1", subject: null, bumpedAt: minute(at), createdAt: minute(at), replyCount: 0, audience: null, ownerAddress: PLAIN, about: null, kind: null, ...fields });
  db.post.rows.push({ id: newId(), threadId: id, comment: says, imageHash: null, walletAddress: PLAIN, posterId: "abcd1234", isOp: true, anonymous: false, audience: null, createdAt: minute(at) });
  return id;
}

const switchOn = (team: string, more: object = { public: true }, who: string | null = ADMIN) => change(as(who, undefined, { team, ...more }, "PATCH"));
const stream = async (query = "") => (await (await feed(as(null, `http://localhost/api/forum/feed?${query}`))).json()).items as any[];
const teamsIn = (items: any[]) => new Set(items.flatMap((i) => (i.type === "update" ? [i.key.split(":")[1]] : [])));
const agreed = async () => (await (await official(as(null))).json()).agreed as string[];

beforeEach(() => {
  process.env.DATABASE_URL = "mongodb://test";
  process.env.VERCEL_ENV = "production";
  for (const t of ["board", "thread", "post", "reaction", "user", "partner"] as const) db[t].rows.length = 0;
  db.board.rows.push({ id: "b1", name: "energy", title: "Energy", audience: null });
  const person = { username: null, discordId: null, level: 3, xp: 5, coins: 5, crewMemberships: [] };
  db.user.rows.push(
    { ...person, id: "u1", address: PLAIN, handle: "plain" },
    { ...person, id: "u2", address: EXPERT, handle: "expert", verifiedTeam: "ember", verifiedRole: "Analyst" },
    { ...person, id: "u3", address: ADMIN, handle: "boss" }
  );
});
afterEach(() => {
  delete process.env.VERCEL_ENV;
});

describe("the switch", () => {
  it("is for admins only, to read and to change", async () => {
    for (const who of [null, PLAIN, EXPERT]) {
      const status = who ? 403 : 401;
      expect((await list(as(who))).status).toBe(status);
      expect((await switchOn("ember", { public: true }, who)).status).toBe(status);
    }
    expect(db.partner.rows).toHaveLength(0);
    const { organisations } = await (await list(as(ADMIN))).json();
    expect(organisations.map((o: any) => o.team)).toEqual(EVERY_TEAM);
    expect(organisations.filter((o: any) => o.public).map((o: any) => o.team)).toEqual(OURS);
    expect(organisations.find((o: any) => o.team === "ember")).toMatchObject({ status: "new", public: false, contact: "", note: "" });
  });

  it("means they said yes, and taking the yes back switches it off", async () => {
    expect(standAfter({ public: false, status: "new" }, { public: true })).toEqual({ public: true, status: "yes" });
    expect(standAfter({ public: false, status: "asked" }, { status: "yes" })).toEqual({ public: false, status: "yes" });
    expect(standAfter({ public: true, status: "yes" }, { public: false })).toEqual({ public: false, status: "yes" });
    for (const status of ["new", "asked", "no"] as const) expect(standAfter({ public: true, status: "yes" }, { status })).toEqual({ public: false, status });

    expect((await (await switchOn("ember")).json()).organisation).toMatchObject({ public: true, status: "yes", changedBy: "boss" });
    expect(await agreed()).toEqual([...OURS, "ember"]);
    await switchOn("ember", { status: "no" });
    expect(await agreed()).toEqual(OURS);
  });

  it("keeps a contact and a note for admins, and sends neither anywhere else", async () => {
    await switchOn("ember", { public: true, contact: " Ana, ana@ember.test ", note: "Said yes on the phone" });
    expect(db.partner.rows).toHaveLength(1);
    expect((await (await list(as(ADMIN))).json()).organisations.find((o: any) => o.team === "ember")).toMatchObject({ contact: "Ana, ana@ember.test", note: "Said yes on the phone" });
    const elsewhere = [await official(as(null)), await feed(as(null, "http://localhost/api/forum/feed?team=ember")), await about(as(null, `http://localhost/api/forum/about?about=${NEWS}`))];
    for (const res of elsewhere) expect(await res.text()).not.toMatch(/ana@|on the phone/);
    // Writing a note does not touch the switch, or say that somebody changed it.
    const before = { ...db.partner.rows[0] };
    await switchOn("ember", { note: "" });
    expect(db.partner.rows[0]).toMatchObject({ public: true, status: "yes", note: null, contact: before.contact, changedAt: before.changedAt });
  });

  it("refuses an organisation that is not here, and our own", async () => {
    expect((await switchOn("nobody")).status).toBe(422);
    expect((await switchOn(OURS[0], { public: false })).status).toBe(422);
    expect((await switchOn("ember", { status: "maybe" })).status).toBe(422);
    expect(db.partner.rows).toHaveLength(0);
  });
});

describe("the live site before anybody agreed", () => {
  it("shows no organisation's news or trips, on any page of the stream", async () => {
    for (const query of ["", "view=official", "place=news", "sort=busy", "team=ember", "teams=ember,rfcx", "board=energy"])
      expect(Array.from(teamsIn((await stream(query)).filter((i) => !i.key?.startsWith("story:")))).filter((t) => !OURS.includes(t))).toEqual([]);
  });

  it("lets Isbjorn's story stand in for them, open to everyone, until they speak for themselves", async () => {
    const stories = async (query = "") => (await stream(query)).filter((i) => i.key?.startsWith("story:")).map((i) => i.key);
    expect((await stream("board=energy")).find((i) => i.key === "story:ember")).toMatchObject({ official: false, canReply: true });
    expect((await stories("board=energy")).every((key) => findStory(key.slice(6))?.cat === "Energy")).toBe(true);
    for (const query of ["view=official", "place=news", "place=people", "view=building"]) expect(await stories(query)).toEqual([]);
    await switchOn("ember");
    expect(await stories("board=energy")).not.toContain("story:ember");
    expect((await stream("board=energy")).some((i) => i.key === NEWS)).toBe(true);
  });

  it("says not here about their page, their news and reactions to it, and still opens the story", async () => {
    for (const key of ["org:ember", NEWS]) expect((await about(as(null, `http://localhost/api/forum/about?about=${key}`))).status).toBe(404);
    expect((await react(as(PLAIN, undefined, { target: NEWS, emoji: "💚", on: true }))).status).toBe(404);
    expect((await about(as(null, "http://localhost/api/forum/about?about=story:ember"))).status).toBe(200);
    expect((await react(as(PLAIN, undefined, { target: "story:ember", emoji: "💚", on: true }))).status).toBe(200);
  });

  it("closes talk under their news, everywhere it could be read, until they agree", async () => {
    const id = thread(1, { about: NEWS, subject: "Singapore headline" }, "a word about electrotech");
    const seen = async () => [
      (await stream()).some((i) => i.id === id),
      (await stream("sort=busy")).some((i) => i.id === id),
      (await open(as(null), { params: { threadId: id } })).status === 200,
      JSON.stringify(await (await search(as(null, "http://localhost/api/search?q=electrotech"))).json()).includes(id),
      JSON.stringify(await (await comments(as(null), { params: { address: PLAIN } })).json()).includes(id),
    ];
    expect(await seen()).toEqual([false, false, false, false, false]);
    expect((await (await talk(as(null))).json()).teams).toEqual({});
    await switchOn("ember");
    expect(await seen()).toEqual([true, expect.any(Boolean), true, true, true]);
  });

  it("keeps what people wrote about them, without pointing at them", async () => {
    const id = thread(1, { about: "org:ember" });
    expect((await stream()).find((i) => i.id === id)).toMatchObject({ about: null, first: { comment: "post 1" } });
    await switchOn("ember");
    expect((await stream()).find((i) => i.id === id)).toMatchObject({ about: "org:ember" });
  });

  it("saves a new post about them as a post on the topic", async () => {
    const say = () => start(as(PLAIN, undefined, { comment: "hello", about: "org:ember", anonymous: false }), { params: { boardName: "energy" } });
    expect((await say()).status).toBe(200);
    expect(db.thread.rows[0].about).toBeNull();
  });

  it("does not list them in search, and lists every story", () => {
    const entries = siteEntries("2026-12-31", OURS);
    expect(entries.filter((e) => e.kind === "Organisations")).toHaveLength(OURS.length);
    expect(entries.filter((e) => (e.kind === "Trips" || e.kind === "News") && !e.note.startsWith("Isbjorn,"))).toEqual([]);
    expect(entries.filter((e) => e.kind === "Stories")).toHaveLength(EVERY_TEAM.length);
    expect(siteEntries("2026-12-31", EVERY_TEAM).filter((e) => e.kind === "Organisations")).toHaveLength(EVERY_TEAM.length);
  });

  it("shows only our own when the list does not load", async () => {
    const real = db.partner.findMany;
    db.partner.rows.push({ team: "ember", public: true });
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    db.partner.findMany = async () => Promise.reject(new Error("down"));
    expect(await agreed()).toEqual(OURS);
    db.partner.findMany = real;
    quiet.mockRestore();
    expect(await agreed()).toEqual([...OURS, "ember"]);
  });
});

it("shows an organisation's news once it is switched on, and nobody else's", async () => {
  await switchOn("ember");
  expect(Array.from(teamsIn(await stream("view=official"))).filter((t) => !OURS.includes(t))).toEqual(["ember"]);
  expect((await about(as(null, `http://localhost/api/forum/about?about=${NEWS}`))).status).toBe(200);
});

it("shows every organisation on a preview, and still says who agreed", async () => {
  process.env.VERCEL_ENV = "preview";
  expect(teamsIn(await stream("view=official")).size).toBeGreaterThan(3);
  expect((await about(as(null, "http://localhost/api/forum/about?about=org:ember"))).status).toBe(200);
  expect(await agreed()).toEqual(OURS);
});

it("knows what waits for a yes", () => {
  expect(["org:ember", NEWS, "trip:rfcx:2027-01-31"].map((k) => waitsForYes(k, OURS))).toEqual([true, true, true]);
  expect(["story:ember", `org:${OURS[0]}`, null, undefined, "", "hello"].map((k) => waitsForYes(k, OURS))).toEqual([false, false, false, false, false, false]);
  expect(waitsForYes(NEWS, ["ember"])).toBe(false);
});
