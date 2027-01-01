import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { forumDb, newId, table } from "./fake-db";

const more = ["wallMessage", "crew", "entry", "proof", "scoutIntent", "scoutLog", "researchEvent", "uploadLink"] as const;
const db = Object.assign(forumDb(), Object.fromEntries(more.map((name) => [name, table([])])) as Record<(typeof more)[number], ReturnType<typeof table>>);
const { create } = db.builderProject;
db.builderProject.create = async (q) => ({ ...(await create(q)), updatedAt: new Date(), owner: { handle: "ana", address: "0xaa" }, crew: null });
const tables = Object.values(db).filter((t): t is ReturnType<typeof table> => typeof t === "object" && "rows" in t);

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
jest.mock("@/lib/discord/notify", () => ({ notifyNewThread: async () => {}, notifyNewReply: async () => {} }));
jest.mock("@/lib/world/seasons", () => ({ getCurrentSeason: async () => ({ id: "s1", number: 1, endsAt: new Date(0) }), submissionsOpen: () => true }));
jest.mock("@/lib/world/queries", () => ({ currentSeasonNumber: async () => 1 }));
jest.mock("@/lib/storage/r2", () => ({ presignMediaUpload: async () => ({ ok: true, uploadUrl: "https://up", url: "https://media/x", contentType: "image/png" }) }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-pace-tests-only";
process.env.WORLD_ADMIN_ADDRESSES = "0x00000000000000000000000000000000000000cc";

import { flaggerKey, reactorKey } from "@/lib/forum/reactions";
import { streamPage } from "@/lib/forum/stream";
import { STORIES } from "@/lib/stories";
import { PACE } from "@/lib/world/config";
import { pace, uploaderKey } from "@/lib/world/pace";
import { setSession } from "@/lib/world/session";
import { POST as start } from "@/app/api/forum/boards/[boardName]/threads/route";
import { POST as flag } from "@/app/api/forum/flags/route";
import { POST as react } from "@/app/api/forum/reactions/route";
import { POST as reply } from "@/app/api/forum/threads/[threadId]/route";
import { POST as upload } from "@/app/api/upload/route";
import { POST as leaveNote } from "@/app/api/users/[address]/wall/route";
import { POST as addProject } from "@/app/api/world/builder-projects/route";
import { POST as startCrew } from "@/app/api/world/crews/route";
import { POST as enter } from "@/app/api/world/entries/route";
import { POST as addProof } from "@/app/api/world/me/proofs/route";
import { POST as submitPaper } from "@/app/api/world/research/submit/route";
import { POST as look } from "@/app/api/world/scout/intents/route";

type Doing = keyof typeof PACE;
const DOING = Object.keys(PACE) as Doing[];

const [ANA, BEN, ADMIN] = ["aa", "bb", "cc"].map((x) => `0x${x.padStart(40, "0")}`);
const ana = { id: "u1", address: ANA };
const ben = { id: "u2", address: BEN };
const shout = (address: string) => `0x${address.slice(2).toUpperCase()}`;
const SLOW_DOWN = { status: 429, message: "You are going fast. Try again in a few minutes." };

/** One row, the way the routes save it. */
const WORKS = [["builderProject", "ownerId"], ["crew", "createdById"], ["entry", "authorId"], ["proof", "userId"], ["scoutIntent", "userId"]] as const;
let turn = 0;
const wrote: Record<Doing, (who: typeof ana) => unknown> = {
  posts: ({ address }) => db.thread.create({ data: { about: null, ownerAddress: address } }),
  replies: ({ address }) => db.post.create({ data: { imageHash: null, walletAddress: address } }),
  reactions: ({ address }, target = newId()) => db.reaction.create({ data: { target, emoji: "🌊", who: reactorKey(target, address) } }),
  flags: ({ address }, postId = newId()) => db.postFlag.create({ data: { postId, who: flaggerKey(postId, address) } }),
  notes: ({ address }) => db.wallMessage.create({ data: { authorAddress: address } }),
  uploads: ({ address }) => db.uploadLink.create({ data: { who: uploaderKey(address) } }),
  works: ({ id }) => {
    const [name, owner] = WORKS[turn++ % WORKS.length];
    return db[name].create({ data: { [owner]: id } });
  },
};
const many = (n: number, doing: Doing, who = ana) => Array.from({ length: n }, () => wrote[doing](who));

function as(address: string, body: object) {
  const res = NextResponse.json({});
  setSession(res, address as `0x${string}`);
  return new NextRequest("http://localhost/api", { method: "POST", headers: { cookie: `world_session=${res.cookies.get("world_session")!.value}` }, body: JSON.stringify(body) });
}

/** A conversation of Ben's that everyone can read and answer. */
function talk() {
  const [threadId, postId] = [newId(), newId()];
  const at = new Date(Date.now() - 86_400_000);
  db.thread.rows.push({ id: threadId, boardId: "b1", subject: "Tides", about: null, audience: null, ownerAddress: BEN, bumpedAt: at, createdAt: at, replyCount: 0 });
  db.post.rows.push({ id: postId, threadId, comment: "Hello", imageHash: null, walletAddress: BEN, posterId: "x", isOp: true, anonymous: false, audience: null, createdAt: at });
  return { threadId, postId };
}

const say = (address: string, body: object = {}) => start(as(address, { comment: "Hello there", ...body }), { params: { boardName: "energy" } });
const answer = (address: string, threadId: string, body: object = {}) => reply(as(address, { comment: "Me too", ...body }), { params: { threadId } });
const note = (address: string) => leaveNote(as(address, { content: "Good to meet you" }), { params: { address: BEN } });
const project = (address: string, body: object = {}) => addProject(as(address, { title: "Warm homes", summary: "Heat pumps for forty homes.", topic: "energy", ...body }));

beforeEach(() => {
  tables.forEach((t) => (t.rows.length = 0));
  db.board.rows.push({ id: "b1", name: "energy", title: "Energy", audience: null, totalThreadsCreated: 0 });
  const person = { username: null, discordId: null, level: 3, xp: 5, coins: 5, crewMemberships: [] };
  db.user.rows.push({ ...person, ...ana, handle: "ana" }, { ...person, ...ben, handle: "ben" }, { ...person, id: "u3", address: ADMIN, handle: "mod" });
  db.researchEvent.rows.push({ id: "r1", status: "LIVE", deadline: new Date(Date.now() + 86_400_000), minWordCount: 1, seasonId: "s1" });
});

describe("how fast one account can write", () => {
  it("has the limits we agreed on", () => {
    expect(PACE).toMatchObject({
      posts: { most: 6, minutes: 60 },
      replies: { most: 40, minutes: 10 },
      reactions: { most: 120, minutes: 10 },
      flags: { most: 20, minutes: 60 },
      notes: { most: 20, minutes: 60 },
      uploads: { most: 30, minutes: 60 },
    });
  });

  it.each(DOING)("%s: free up to the limit, then a short wait, for that account only", async (doing) => {
    const { most, minutes } = PACE[doing];
    many(most - 1, doing);
    await expect(pace(ana, doing)).resolves.toBeUndefined();
    many(1, doing);
    await expect(pace(ana, doing)).rejects.toMatchObject(SLOW_DOWN);
    await expect(pace(ben, doing)).resolves.toBeUndefined();

    const before = new Date(Date.now() - minutes * 60_000 - 1000);
    for (const row of tables.flatMap((t) => t.rows)) if (row.createdAt) row.createdAt = before;
    await expect(pace(ana, doing)).resolves.toBeUndefined();
  });

  it.each(DOING.filter((d) => d !== "works"))("%s: the same account, however its address is spelled", async (doing) => {
    const { most } = PACE[doing];
    many(most - 1, doing, { ...ana, address: shout(ANA) });
    await expect(pace(ana, doing)).resolves.toBeUndefined();
    many(1, doing);
    await expect(pace(ana, doing)).rejects.toMatchObject(SLOW_DOWN);
    await expect(pace({ ...ana, address: shout(ANA) }, doing)).rejects.toMatchObject(SLOW_DOWN);
  });

  it.each(DOING)("%s: says nothing about what other people wrote, signed or not", async (doing) => {
    many(PACE[doing].most * 2, doing, ben);
    await expect(pace(ana, doing)).resolves.toBeUndefined();
  });

  it.each(DOING)("%s: no limit for admins", async (doing) => {
    const admins = [{ id: "u3", address: ADMIN }, { id: "u4", address: shout(ADMIN) }, { id: "u5", address: BEN, discordId: "1078316901953966132" }];
    for (const admin of admins) {
      many(PACE[doing].most * 2, doing, admin);
      await expect(pace(admin, doing)).resolves.toBeUndefined();
    }
  });
});

describe("every way to write asks first, and saves nothing past the limit", () => {
  const mine = () => db.post.rows.filter((p) => p.walletAddress === ANA);
  const routes: [string, Doing, () => unknown[], () => Promise<Response>][] = [
    ["a new post", "posts", () => db.thread.rows, () => say(ANA)],
    ["a reply", "replies", mine, () => answer(ANA, talk().threadId)],
    ["an emoji", "reactions", () => db.reaction.rows, () => react(as(ANA, { target: talk().postId, emoji: "🐻‍❄️", on: true }))],
    ["a flag", "flags", () => db.postFlag.rows, () => flag(as(ANA, { postId: talk().postId }))],
    ["a note on a wall", "notes", () => db.wallMessage.rows, () => note(ANA)],
    ["a link to upload to", "uploads", () => db.uploadLink.rows, () => upload(as(ANA, { contentType: "image/png", size: 10 }))],
    ["a project", "works", () => db.builderProject.rows, () => project(ANA)],
    ["a crew", "works", () => db.crew.rows, () => startCrew(as(ANA, { name: `Crew ${newId()}` }))],
    ["an entry", "works", () => db.entry.rows, () => enter(as(ANA, { tournament: "GTM", title: "Warm homes", summary: "Forty homes, one winter, less heat lost.", url: "https://example.org" }))],
    ["a paper", "works", () => db.entry.rows, () => submitPaper(as(ANA, { title: "On warm homes", summary: "Forty homes, one winter, less heat lost.", body: "word ".repeat(200) }))],
    ["a proof", "works", () => db.proof.rows, () => addProof(as(ANA, { kind: "SHIPPED", title: "Forty heat pumps" }))],
    ["something to look for", "works", () => db.scoutIntent.rows, () => look(as(ANA, { type: "ROLE", text: "A crew that knows heat pumps well" }))],
  ];

  it.each(routes)("%s", async (_name, doing, saved, call) => {
    many(PACE[doing].most - 1, doing);
    expect((await call()).status).toBeLessThan(300);

    many(1, doing);
    const kept = saved().length;
    const refused = await call();
    expect([refused.status, await refused.json()]).toEqual([SLOW_DOWN.status, { error: SLOW_DOWN.message }]);
    expect(saved()).toHaveLength(kept);
  });

  it("counts every link to upload to, posted or not, and never keeps whose it was", async () => {
    for (let i = 0; i < PACE.uploads.most; i++) expect((await upload(as(ANA, { contentType: "image/png", size: 10 }))).status).toBe(200);
    expect(db.post.rows).toHaveLength(0);
    expect((await upload(as(ANA, { contentType: "image/png", size: 10 }))).status).toBe(429);
    expect((await upload(as(BEN, { contentType: "image/png", size: 10 }))).status).toBe(200);
    expect(db.uploadLink.rows).toHaveLength(PACE.uploads.most + 1);
    expect(JSON.stringify(db.uploadLink.rows)).not.toMatch(new RegExp(`${ANA.slice(2)}|${BEN.slice(2)}`, "i"));
    // Yesterday's links are forgotten the next time anybody asks.
    for (const row of db.uploadLink.rows) row.createdAt = new Date(Date.now() - 2 * 86_400_000);
    expect((await upload(as(ANA, { contentType: "image/png", size: 10 }))).status).toBe(200);
    expect(db.uploadLink.rows).toHaveLength(1);
  });

  it("lets go of an emoji at any pace", async () => {
    const { postId: target } = talk();
    many(PACE.reactions.most, "reactions");
    expect((await react(as(ANA, { target, emoji: "🌊", on: false }))).status).toBe(200);
  });

  it("does not save half a project when its post has to wait", async () => {
    many(PACE.posts.most, "posts");
    expect((await project(ANA, { tell: true })).status).toBe(429);
    expect(db.builderProject.rows).toHaveLength(0);
    expect((await project(ANA)).status).toBe(201);
  });
});

describe("somebody with a lot to say", () => {
  it("never meets a limit", async () => {
    const { threadId } = talk();
    const statuses: number[] = [];
    const did = async (n: number, what: (i: number) => Promise<Response>) => {
      for (let i = 0; i < n; i++) statuses.push((await what(i)).status);
    };
    await did(4, () => say(ANA));
    // The first word under a story starts its conversation, and still counts as a reply.
    await did(10, (i) => say(ANA, { about: `story:${STORIES[i].id}` }));
    await did(15, (i) => answer(ANA, threadId, { anonymous: i % 2 === 0 }));
    const posts = db.post.rows.map((p) => p.id);
    await did(posts.length * 2, (i) => react(as(ANA, { target: posts[i % posts.length], emoji: i < posts.length ? "🌊" : "🐟", on: true })));
    await did(5, (i) => flag(as(ANA, { postId: posts[i] })));
    await did(6, () => note(ANA));
    await did(8, () => upload(as(ANA, { contentType: "image/png", size: 10 })));
    await did(3, () => project(ANA));
    expect(statuses.filter((s) => s >= 300)).toEqual([]);
    expect(db.thread.rows.filter((t) => t.about?.startsWith("story:"))).toHaveLength(10);
    // Asked again in the same hour, still only four of those were new posts.
    await expect(pace(ana, "posts")).resolves.toBeUndefined();
  });
});

describe("a community with a long memory", () => {
  it("keeps every conversation, and the timeline reaches all of them", async () => {
    const old = Array.from({ length: 120 }, (_, i) => {
      const at = new Date(Date.UTC(2026, 10, 1, 0, i));
      const id = newId();
      db.thread.rows.push({ id, boardId: "b1", subject: null, about: null, audience: null, ownerAddress: BEN, bumpedAt: at, createdAt: at, replyCount: 0 });
      db.post.rows.push({ id: newId(), threadId: id, comment: `Number ${i}`, imageHash: null, walletAddress: BEN, posterId: "x", isOp: false, anonymous: true, audience: null, createdAt: at });
      return id;
    });
    const { threadId } = await (await say(ANA)).json();
    db.thread.rows.at(-1)!.bumpedAt = new Date();
    expect(db.thread.rows.filter((t) => t.deleted)).toHaveLength(0);

    const seen: string[] = [];
    let before: Date | null = null;
    for (let i = 0; i < 50; i++) {
      const page: Awaited<ReturnType<typeof streamPage>> = await streamPage({ viewer: {}, board: "energy", place: "people", before });
      seen.push(...page.items.flatMap((item) => (item.type === "thread" ? [item.id] : [])));
      if (!page.next) break;
      before = new Date(page.next);
    }
    expect(seen).toEqual([threadId, ...old.reverse()]);
  });
});
