import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { forumDb, newId } from "./fake-db";

const db = forumDb();
const told = { thread: jest.fn<any>(async () => {}), reply: jest.fn<any>(async () => {}) };

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
jest.mock("@/lib/discord/notify", () => ({ notifyNewThread: told.thread, notifyNewReply: told.reply }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-forum-tests-only";
process.env.WORLD_ADMIN_ADDRESSES = "0x00000000000000000000000000000000000000cc";

import { findSubject, isShared, teamUpdates } from "@/lib/forum/about";
import { isEmoji, MAX_EACH, tally } from "@/lib/forum/reactions";
import { streamPage, wholeThread } from "@/lib/forum/stream";
import { STORIES } from "@/lib/stories";
import { QUESTION } from "@/lib/vote";
import { setSession } from "@/lib/world/session";
import { GET as search } from "@/app/api/search/route";
import { GET as listFlags, PATCH as settle, POST as flag } from "@/app/api/forum/flags/route";
import { DELETE as remove } from "@/app/api/forum/posts/[postId]/route";
import { POST as react } from "@/app/api/forum/reactions/route";
import { PATCH as pin, POST as reply } from "@/app/api/forum/threads/[threadId]/route";
import { GET as listCommunities, PATCH as chooseMod, POST as joinCommunity } from "@/app/api/forum/communities/route";
import { POST as start } from "@/app/api/forum/boards/[boardName]/threads/route";

const ANA = "0x00000000000000000000000000000000000000aa";
const BEN = "0x00000000000000000000000000000000000000bb";
const ADMIN = "0x00000000000000000000000000000000000000cc";
const ELDERS = { kind: "attributes", require: [{ attr: "nodeType", atLeast: "ELDER" }] };
const NEWS = "news:ember:singapore-and-the-electrotech-revolution";

function as(address: string | null, body?: object, url = "http://localhost/api") {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest(url, body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
}

const minute = (n: number) => new Date(Date.UTC(2026, 11, 30, 10, n));

function thread(at: number, fields: object = {}, posts: object[] = [{}]) {
  const id = newId();
  const boardId = db.board.rows[0].id;
  db.thread.rows.push({ id, boardId, subject: null, bumpedAt: minute(at), createdAt: minute(at), replyCount: 0, audience: null, ownerAddress: ANA, about: null, ...fields });
  posts.forEach((p, i) =>
    db.post.rows.push({ id: newId(), threadId: id, comment: `post ${at}.${i}`, imageHash: null, walletAddress: ANA, posterId: "abcd1234", isOp: false, anonymous: true, audience: null, createdAt: new Date(+minute(at) + i), ...p })
  );
  return id;
}

const everything = async (ask: object = {}) => {
  const items = [];
  let before: Date | null = null;
  for (let i = 0; i < 40; i++) {
    const page: Awaited<ReturnType<typeof streamPage>> = await streamPage({ viewer: {}, limit: 3, ...ask, before });
    items.push(...page.items);
    if (!page.next) return items;
    before = new Date(page.next);
  }
  throw new Error("The stream never ends");
};

beforeEach(() => {
  for (const t of ["board", "thread", "post", "reaction", "postFlag", "user", "boardMember"] as const) db[t].rows.length = 0;
  db.board.rows.push({ id: "b1", name: "energy", title: "Energy", audience: null }, { id: "b2", name: "defi", title: "DeFi", audience: null });
  const person = { username: null, discordId: null, level: 3, xp: 5, coins: 5, crewMemberships: [] };
  db.user.rows.push({ ...person, id: "u1", address: ANA, handle: "ana" }, { ...person, id: "u2", address: BEN, handle: null }, { ...person, id: "u3", address: ADMIN, handle: "mod" });
  jest.clearAllMocks();
});

describe("the stream", () => {
  it("shows every open thread and every team update exactly once, newest first", async () => {
    const open = Array.from({ length: 9 }, (_, i) => thread(i));
    const items = await everything();
    const updates = teamUpdates({ today: new Date().toISOString().slice(0, 10) });
    expect(items.filter((i) => i.type === "thread").map((i: any) => i.id).sort()).toEqual([...open].sort());
    expect(items.filter((i) => i.type === "update").map((i: any) => i.key).sort()).toEqual(updates.map((u) => u.key).sort());
    expect([...items].sort((a, b) => b.at.localeCompare(a.at))).toEqual(items);
  });

  it("never sends a thread the reader may not open, even when a whole batch is closed", async () => {
    for (let i = 10; i < 59; i++) thread(i, { audience: ELDERS });
    const open = thread(1);
    const page = await streamPage({ viewer: {}, board: "energy", limit: 1 });
    expect(page.items[0]).toMatchObject({ id: open });
    expect(JSON.stringify(await everything())).not.toContain("post 10");
    expect((await everything({ viewer: { address: BEN, nodeType: "ELDER" } })).filter((i) => i.type === "thread")).toHaveLength(50);
  });

  it("leaves a closed reply out of the preview and says only what would open it in the whole thread", async () => {
    const id = thread(1, {}, [{}, { comment: "for elders", audience: ELDERS, walletAddress: BEN }, { comment: "for all" }]);
    const [item] = (await everything()).filter((i) => i.type === "thread") as any[];
    expect(item.latest.map((p: any) => p.comment)).toEqual(["for all"]);
    const whole = JSON.stringify(await wholeThread(id, {}));
    expect(whole).not.toContain("for elders");
    expect(whole).toContain('"withheld":true');
  });

  it("keeps an anonymous author's address and name on the server", async () => {
    const id = thread(1, {}, [{ anonymous: true }, { anonymous: undefined }, { anonymous: false }]);
    const { posts } = await wholeThread(id, {});
    expect(posts.map((p: any) => p.author.name)).toEqual(["Anonymous", "Anonymous", "ana"]);
    expect(JSON.stringify(posts.slice(0, 2)).toLowerCase()).not.toContain(ANA);
    expect(JSON.stringify(await everything())).not.toContain("ownerAddress");
  });

  it("shows the conversation in place of the news once somebody talks about it", async () => {
    thread(1, { about: NEWS });
    const items = await everything({ teams: ["ember"] });
    expect(items.some((i) => i.type === "update" && i.key === NEWS)).toBe(false);
    expect(items.filter((i) => i.type === "thread" && i.about === NEWS)).toHaveLength(1);
    expect(items.every((i) => (i.type === "thread" ? i.about : i.key)?.includes("ember"))).toBe(true);
  });

  it("leaves the old blockchain boards out unless you ask for one", async () => {
    const old = thread(1, { boardId: "b2" });
    expect((await everything()).some((i) => i.type === "thread")).toBe(false);
    expect((await everything({ board: "defi" })).map((i: any) => i.id)).toEqual([old]);
  });
});

describe("what a conversation can be about", () => {
  it("finds every vote option, and has one key for each thing", () => {
    for (const o of QUESTION.options) expect(findSubject(o.about)).toMatchObject({ kind: "news", title: o.title });
    for (const s of STORIES) expect(findSubject(`org:${s.id}`)?.team).toBe(s);
    const keys = teamUpdates({ today: "2026-01-01" }).map((u) => u.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(findSubject("org:nobody")).toBeUndefined();
    expect(findSubject({ in: [] })).toBeUndefined();
  });

  it("drops a trip once it starts", () => {
    const trips = (today: string) => teamUpdates({ today }).filter((u) => u.kind === "trip").length;
    expect(trips("2027-01-30")).toBe(trips("2027-01-31") + 1);
  });
});

describe("saying something", () => {
  const post = (who: string | null, board: string, body: object) => start(as(who, body), { params: { boardName: board } });

  it("needs a signed-in person and some words", async () => {
    expect((await post(null, "energy", { comment: "hi" })).status).toBe(401);
    expect((await post(ANA, "energy", { comment: "   " })).status).toBe(422);
    expect((await post(ANA, "energy", {})).status).toBe(422);
    expect((await post(ANA, "nowhere", { comment: "hi" })).status).toBe(404);
    expect(db.post.rows).toHaveLength(0);
  });

  it("takes nothing new on an old blockchain board", async () => {
    const res = await post(ANA, "defi", { comment: "gm" });
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/closed/);
    expect(db.thread.rows).toHaveLength(0);
  });

  it("is anonymous unless the author says otherwise, and keeps closed words off Discord", async () => {
    await post(ANA, "energy", { comment: "open" });
    expect(db.post.rows[0]).toMatchObject({ anonymous: true, isOp: false });
    expect(told.thread.mock.calls[0][0]).toMatchObject({ anonymous: true, username: undefined });
    await post(ANA, "energy", { comment: "closed", audience: ELDERS });
    expect(told.thread).toHaveBeenCalledTimes(1);
    const { threadId } = await (await post(ANA, "energy", { comment: "open too", anonymous: false })).json();
    await reply(as(BEN, { comment: "psst", audience: ELDERS }), { params: { threadId } });
    expect(told.reply).not.toHaveBeenCalled();
  });

  it("gives the first comment on some news a thread, and the next one a place in it", async () => {
    for (const u of db.user.rows) u.verifiedTeam = "ember";
    const first = await (await post(ANA, "energy", { comment: "good news", about: NEWS, audience: ELDERS, anonymous: false })).json();
    const second = await (await post(BEN, "energy", { comment: "agreed", about: NEWS, anonymous: false })).json();
    expect(second.threadId).toBe(first.threadId);
    expect(db.thread.rows).toHaveLength(1);
    expect(db.thread.rows[0]).toMatchObject({ about: NEWS, subject: findSubject(NEWS)!.title });
    expect((await wholeThread(first.threadId, {})).posts).toHaveLength(2);
    const team = findSubject("org:ember")!;
    expect(isShared(team)).toBe(false);
    await post(ANA, "energy", { comment: "one", about: team.key });
    await post(ANA, "energy", { comment: "two", about: team.key });
    expect(db.thread.rows).toHaveLength(3);
  });

  it("does not let anyone reply where they may not read", async () => {
    const id = thread(1, { audience: ELDERS });
    expect((await reply(as(BEN, { comment: "hello?" }), { params: { threadId: id } })).status).toBe(404);
    expect((await reply(as(BEN, { comment: "hello?" }), { params: { threadId: "nonsense" } })).status).toBe(404);
    expect(db.post.rows).toHaveLength(1);
  });

  it("gives an author a different, keyed id on every board", async () => {
    db.board.rows.push({ id: "b3", name: "oceans", title: "Oceans", audience: null });
    await post(ANA, "energy", { comment: "a" });
    await post(ANA, "oceans", { comment: "b" });
    const [a, b] = db.post.rows.map((p) => p.posterId);
    expect(a).toMatch(/^[0-9a-f]{8}$/);
    expect(a).not.toBe(b);
  });
});

describe("reactions", () => {
  const send = (who: string | null, body: object) => react(as(who, body));

  it("takes one emoji and nothing else", () => {
    for (const yes of ["👍", "💚", "🐻‍❄️", "👩🏽‍🔬", "🇳🇴", "1️⃣", "❤️"]) expect(isEmoji(yes)).toBe(true);
    for (const no of ["", "a", "1", "👍👍", "<b>", "👍a", 4, null, "ok"]) expect(isEmoji(no)).toBe(false);
  });

  it("adds, counts once per person, takes back, and never says who", async () => {
    const id = thread(1);
    const target = db.post.rows.find((p) => p.threadId === id)!.id;
    expect((await send(null, { target, emoji: "👍", on: true })).status).toBe(401);
    await send(ANA, { target, emoji: "👍", on: true });
    await send(ANA, { target, emoji: "👍", on: true });
    const both = await (await send(BEN, { target, emoji: "👍", on: true })).json();
    expect(both.reactions).toEqual([{ emoji: "👍", count: 2, mine: true }]);
    expect(JSON.stringify(db.reaction.rows).toLowerCase()).not.toMatch(/0x0/);
    expect((await (await send(ANA, { target, emoji: "👍", on: false })).json()).reactions).toEqual([{ emoji: "👍", count: 1, mine: false }]);
  });

  it("works on news nobody has talked about, and not on what you cannot read", async () => {
    expect((await send(ANA, { target: NEWS, emoji: "💚", on: true })).status).toBe(200);
    const item = (await everything({ teams: ["ember"] })).find((i) => i.type === "update" && i.key === NEWS);
    expect(item?.reactions).toEqual([{ emoji: "💚", count: 1, mine: false }]);
    thread(1, { audience: ELDERS });
    expect((await send(BEN, { target: db.post.rows[0].id, emoji: "👍", on: true })).status).toBe(404);
    expect((await send(BEN, { target: "news:ember:made-up", emoji: "👍", on: true })).status).toBe(404);
  });

  it("stops at a handful each", async () => {
    const some = ["👍", "💚", "👏", "🤔", "🔥", "🌍", "🌊"];
    const codes = [];
    for (const emoji of some) codes.push((await send(ANA, { target: NEWS, emoji, on: true })).status);
    expect(codes.filter((c) => c === 200)).toHaveLength(MAX_EACH);
    expect(codes[MAX_EACH]).toBe(409);
  });

  it("counts a double row from a race as one", () => {
    const row = { target: "t", emoji: "👍", who: "x" };
    expect(tally([row, row]).get("t")).toEqual([{ emoji: "👍", count: 1, mine: false }]);
  });
});

describe("taking things down", () => {
  const drop = (who: string | null, postId: string) => remove(as(who), { params: { postId } });

  it("lets only the author delete, and what was said is really gone", async () => {
    const id = thread(1, {}, [{ comment: "first" }, { comment: "regret this", walletAddress: BEN }]);
    const post = db.post.rows[1].id;
    expect((await drop(null, post)).status).toBe(401);
    expect((await drop(ANA, post)).status).toBe(404);
    expect((await drop(BEN, "nonsense")).status).toBe(404);
    expect((await drop(BEN, post)).status).toBe(200);
    expect(JSON.stringify(db.post.rows)).not.toContain("regret this");
    expect((await wholeThread(id, { address: BEN })).posts[1]).toEqual({ id: post, withheld: true, requirement: "Deleted by its author." });
  });

  it("brings a flagged post to moderators, without saying who flagged or wrote it", async () => {
    thread(1, {}, [{ comment: "buy my thing" }]);
    const postId = db.post.rows[0].id;
    expect((await flag(as(null, { postId }))).status).toBe(401);
    for (const who of [BEN, BEN, ADMIN]) expect((await flag(as(who, { postId }))).status).toBe(200);
    expect((await listFlags(as(BEN))).status).toBe(403);
    const { waiting } = await (await listFlags(as(ADMIN))).json();
    expect(waiting).toEqual([expect.objectContaining({ id: postId, flags: 2 })]);
    expect(JSON.stringify([waiting, db.postFlag.rows]).toLowerCase()).not.toMatch(/0x0|poster/);
  });

  it("does not let a moderator read a closed post, or judge it unread", async () => {
    thread(1, { audience: ELDERS }, [{ comment: "for elders only" }]);
    const postId = db.post.rows[0].id;
    await flag(as(ANA, { postId }));
    const { waiting } = await (await listFlags(as(ADMIN))).json();
    expect(waiting).toEqual([{ id: postId, flags: 1, closed: true }]);
    expect((await settle(as(ADMIN, { postId, keep: false }))).status).toBe(404);
  });

  it("takes a post out of the stream and search once a moderator says so", async () => {
    thread(1, { subject: "Miracle pills" }, [{ comment: "buy miracle pills" }]);
    const postId = db.post.rows[0].id;
    await flag(as(BEN, { postId }));
    expect((await settle(as(BEN, { postId, keep: false }))).status).toBe(403);
    expect((await settle(as(ADMIN, { postId, keep: false }))).status).toBe(200);
    expect((await everything()).some((i) => i.type === "thread")).toBe(false);
    expect((await (await listFlags(as(ADMIN))).json()).waiting).toEqual([]);
    expect((await react(as(BEN, { target: postId, emoji: "👍", on: true }))).status).toBe(404);
    expect(JSON.stringify(await (await search(as(null, undefined, "http://localhost/api/search?q=miracle"))).json())).not.toContain("buy miracle");
  });
});

describe("search", () => {
  const find = async (q: string, who: string | null = null) => (await (await search(as(who, undefined, `http://localhost/api/search?q=${q}`))).json()).found;

  it("finds open topics by title or by words inside them", async () => {
    const id = thread(1, { subject: "Heat pumps" }, [{ comment: "mine hums at night" }]);
    expect((await find("heat"))[0]).toMatchObject({ kind: "Posts", href: `/forum/thread/${id}` });
    expect((await find("hums"))[0]).toMatchObject({ href: `/forum/thread/${id}` });
  });

  it("finds people by the name they chose, with or without the @, and never by one we lent them", async () => {
    db.user.rows.push({ id: "u9", address: "0x9", handle: "member_abcdefg", username: null, level: 1 });
    expect((await find("@ana"))[0]).toMatchObject({ kind: "People", title: "@ana" });
    expect(await find("member")).toEqual([]);
  });

  it("never names a closed topic, or quotes a closed reply", async () => {
    thread(1, { subject: "Secret seal survey", audience: ELDERS });
    thread(2, { subject: "Open topic" }, [{}, { comment: "the seal is safe", audience: ELDERS }]);
    expect(await find("seal", BEN)).toEqual([]);
  });
});

describe("communities and their mods", () => {
  const join = (who: string | null, board = "energy", more: object = {}) => joinCommunity(as(who, { board, on: true, ...more }));
  const energy = async (who: string | null) => (await (await listCommunities(as(who))).json()).communities.find((c: any) => c.name === "energy");

  it("counts members and never says who they are", async () => {
    expect((await join(null)).status).toBe(401);
    await join(ANA);
    await join(ANA, "energy", { ask: true });
    expect(await energy(BEN)).toEqual({ name: "energy", members: 1, mods: [], joined: false, mod: false, asked: false });
    expect((await energy(ADMIN)).asking).toEqual([{ name: "ana", address: ANA, avatar: null }]);
  });

  it("lets only an admin choose a mod, and nobody make themselves one", async () => {
    await join(ANA, "energy", { mod: true });
    expect((await chooseMod(as(ANA, { board: "energy", address: ANA, mod: true }))).status).toBe(403);
    expect((await energy(ANA)).mod).toBe(false);
    expect((await chooseMod(as(ADMIN, { board: "energy", address: ANA, mod: true }))).status).toBe(200);
    expect((await energy(null)).mods).toEqual([{ name: "ana", address: ANA, avatar: null }]);
  });

  it("lets a mod pin and take down in their own community, and only what they may read", async () => {
    db.board.rows.push({ id: "b3", name: "oceans", title: "Oceans", audience: null });
    db.boardMember.rows.push({ board: "energy", address: BEN, mod: true });
    const [here, there, closed] = [thread(1), thread(2, { boardId: "b3" }), thread(3, { audience: ELDERS })];
    thread(9);
    const press = (id: string, who = BEN) => pin(as(who, { pinned: true }), { params: { threadId: id } });
    expect((await press(here, ANA)).status).toBe(403);
    expect((await press(there)).status).toBe(403);
    expect((await press(closed)).status).toBe(404);
    expect((await press(here)).status).toBe(200);
    const items = (await everything({ board: "energy", place: "people" })) as any[];
    expect(items[0]).toMatchObject({ id: here, pinned: true });
    expect(items.filter((i) => i.id === here)).toHaveLength(1);
    const postIn = (id: string) => db.post.rows.find((p) => p.threadId === id)!.id;
    expect((await settle(as(BEN, { postId: postIn(there), keep: false }))).status).toBe(403);
    expect((await settle(as(BEN, { postId: postIn(here), keep: false }))).status).toBe(200);
  });
});
