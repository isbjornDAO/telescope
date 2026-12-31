import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { forumDb, newId } from "./fake-db";

const db = forumDb();

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
jest.mock("@/lib/discord/notify", () => ({ notifyNewThread: jest.fn(async () => {}), notifyNewReply: jest.fn(async () => {}) }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-forum-tests-only";

import { STORIES } from "@/lib/stories";
import { EXAMPLE_PEOPLE } from "@/lib/forum/example-people";
import { examplePage, PASSED_ON } from "@/lib/forum/examples";
import { topFirst } from "@/lib/forum/top";
import type { Conversation, ThreadView } from "@/lib/forum/types";
import { mediaIn } from "@/lib/post-media";
import { teamOf } from "@/lib/organisations";
import { setSession } from "@/lib/world/session";
import { GET as feed } from "@/app/api/forum/feed/route";
import { GET as about } from "@/app/api/forum/about/route";
import { GET as confirmed } from "@/app/api/forum/official/route";
import { POST as react } from "@/app/api/forum/reactions/route";
import { GET as search } from "@/app/api/search/route";
import { GET as open, POST as reply } from "@/app/api/forum/threads/[threadId]/route";
import { POST as start } from "@/app/api/forum/boards/[boardName]/threads/route";

const PLAIN = "0x00000000000000000000000000000000000000aa";
const EXPERT = "0x00000000000000000000000000000000000000bb"; // Works with Ember, checked by an admin.
const OTHER = "0x00000000000000000000000000000000000000cc"; // Works with another organisation.
const NEWS = "news:ember:singapore-and-the-electrotech-revolution";
const minute = (n: number) => new Date(Date.UTC(2026, 11, 30, 10, n));

function as(address: string | null, body?: object, url = "http://localhost/api") {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest(url, body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
}

function thread(at: number, owner: string, signed: boolean, fields: object = {}) {
  const id = newId();
  db.thread.rows.push({ id, boardId: "b1", subject: null, bumpedAt: minute(at), createdAt: minute(at), replyCount: 0, audience: null, ownerAddress: owner, about: null, kind: null, ...fields });
  db.post.rows.push({ id: newId(), threadId: id, comment: `post ${at}`, imageHash: null, walletAddress: owner, posterId: "abcd1234", isOp: signed, anonymous: !signed, audience: null, createdAt: minute(at) });
  return id;
}

const say = (who: string | null, threadId: string, more: object = {}) => reply(as(who, { comment: "hello", anonymous: false, ...more }), { params: { threadId } });
const sayAbout = (who: string | null, about: string, more: object = {}) => start(as(who, { comment: "hello", about, anonymous: false, ...more }), { params: { boardName: "energy" } });
const stream = async (query: string, who: string | null = null) => (await feed(as(who, undefined, `http://localhost/api/forum/feed?${query}`))).json();
const threadsIn = async (query: string, who: string | null = null) => (await stream(query, who)).items.filter((i: any) => i.type === "thread");

beforeEach(() => {
  process.env.DATABASE_URL = "mongodb://test";
  delete process.env.VERCEL_ENV;
  for (const t of ["board", "thread", "post", "reaction", "user", "builderProject", "liveEvent"] as const) db[t].rows.length = 0;
  db.board.rows.push({ id: "b1", name: "energy", title: "Energy", audience: null });
  const person = { username: null, discordId: null, level: 3, xp: 5, coins: 5, crewMemberships: [] };
  db.user.rows.push(
    { ...person, id: "u1", address: PLAIN, handle: "plain" },
    { ...person, id: "u2", address: EXPERT, handle: "expert", verifiedTeam: "ember", verifiedRole: "Analyst" },
    { ...person, id: "u3", address: OTHER, handle: "other", verifiedTeam: "fishing" }
  );
});
afterEach(() => {
  delete process.env.VERCEL_ENV;
});

describe("who may reply to official posts", () => {
  it("lets verified people and members of organisations in, and says plainly why everyone else is not", async () => {
    const id = thread(1, EXPERT, true);
    expect((await say(null, id)).status).toBe(401);
    const plain = await say(PLAIN, id);
    expect(plain.status).toBe(403);
    expect((await plain.json()).error).toBe("Only verified people and organisations can reply to official posts.");
    // Saying you are verified does not make it so.
    expect((await say(PLAIN, id, { verifiedTeam: "ember", verified: true, canReply: true })).status).toBe(403);
    expect(db.post.rows).toHaveLength(1);
    expect((await say(EXPERT, id)).status).toBe(200);
    expect((await say(OTHER, id)).status).toBe(200);
    expect(db.post.rows).toHaveLength(3);
  });

  it("asks a verified person to sign, since an anonymous reply here would point at so few people", async () => {
    const id = thread(1, EXPERT, true);
    for (const res of [await say(OTHER, id, { anonymous: true }), await sayAbout(OTHER, NEWS, { anonymous: true })]) {
      expect(res.status).toBe(403);
      expect((await res.json()).error).toMatch(/carry your name/);
    }
    expect((await say(PLAIN, id, { anonymous: true })).status).toBe(403);
    expect(db.post.rows).toHaveLength(1);
  });

  it("holds for an organisation's news too, before and after the talk has started", async () => {
    expect((await sayAbout(null, NEWS)).status).toBe(401);
    expect((await sayAbout(PLAIN, NEWS)).status).toBe(403);
    expect(db.thread.rows).toHaveLength(0);
    const { threadId } = await (await sayAbout(OTHER, NEWS)).json();
    expect((await sayAbout(PLAIN, NEWS)).status).toBe(403);
    expect((await say(PLAIN, threadId)).status).toBe(403);
    expect((await sayAbout(EXPERT, NEWS)).status).toBe(200);
    // Reacting stays open to everyone.
    expect((await react(as(PLAIN, { target: NEWS, emoji: "💚", on: true }))).status).toBe(200);
  });

  it("leaves everything else open: people's posts, stories, talk about a team and a verified host's live event", async () => {
    expect((await say(OTHER, thread(1, PLAIN, true))).status).toBe(200);
    expect((await sayAbout(PLAIN, "story:ember")).status).toBe(200);
    expect((await sayAbout(PLAIN, "org:ember")).status).toBe(200);
    const live = thread(2, EXPERT, true);
    db.liveEvent.rows.push({ id: newId(), threadId: live, cancelled: false, title: "Q and A", text: "", startsAt: minute(1), endsAt: minute(9), guest: null, team: "ember", streamUrl: null });
    expect((await say(PLAIN, live)).status).toBe(200);
    expect((await threadsIn("view=official")).find((t: any) => t.id === live)).toMatchObject({ official: true, canReply: true });
  });

  it("treats a verified person's anonymous post like anyone's, so nothing says who wrote it", async () => {
    const id = thread(1, EXPERT, false);
    expect((await threadsIn("")).find((t: any) => t.id === id)).toMatchObject({ official: false, canReply: true });
    expect(await threadsIn("view=official")).toEqual([]);
    expect((await say(PLAIN, id)).status).toBe(200);
  });

  it("tells each reader whether they may reply", async () => {
    const id = thread(1, EXPERT, true);
    const own = thread(2, PLAIN, true);
    const seen = async (who: string | null) => Object.fromEntries((await threadsIn("", who)).map((t: any) => [t.id, t.canReply]));
    for (const who of [null, PLAIN]) expect(await seen(who)).toEqual({ [id]: false, [own]: true });
    for (const who of [EXPERT, OTHER]) expect(await seen(who)).toEqual({ [id]: true, [own]: true });
    const news = (await stream("team=ember", PLAIN)).items.find((i: any) => i.key === NEWS);
    expect(news).toMatchObject({ official: true, canReply: false });
  });
});

describe("the official filter", () => {
  it("holds only news, trips and what verified people signed, and the older values still work", async () => {
    const expert = thread(1, EXPERT, true);
    thread(2, PLAIN, true);
    thread(3, EXPERT, false);
    thread(4, EXPERT, true, { about: "story:ember" });
    for (const query of ["view=official", "place=official", "view=official&sort=busy"]) {
      const { items } = await stream(query);
      expect(items.filter((i: any) => i.type === "thread").map((t: any) => t.id)).toEqual([expert]);
      expect(items.filter((i: any) => i.type === "update").length).toBeGreaterThan(3);
      expect(items.every((i: any) => i.official)).toBe(true);
    }
    expect((await stream("place=news")).items.some((i: any) => i.type === "update")).toBe(true);
    expect((await threadsIn("place=experts")).map((t: any) => t.id)).toContain(expert);
  });

  it("gives the organisation tick only where somebody is verified", async () => {
    thread(1, PLAIN, true);
    const teams = (await (await confirmed(as(null))).json()).teams;
    // Isbjorn makes Telescope, so its own page is always confirmed.
    expect([...teams].sort()).toEqual(["ember", "fishing", "map"]);
    const { items } = await stream("view=official&team=ember,trace");
    for (const i of items) expect(i.confirmed).toBe(i.key.startsWith("news:ember:"));
  });
});

describe("view=building", () => {
  it("shows posts tied to a project and nothing else", async () => {
    const linked = thread(1, PLAIN, true);
    const marked = thread(2, PLAIN, true, { kind: "build" });
    thread(3, PLAIN, true);
    thread(4, PLAIN, true, { kind: "compete" });
    db.builderProject.rows.push({ id: "p1", threadId: linked }, { id: "p2", threadId: null });
    const { items } = await stream("view=building");
    expect(items.map((i: any) => i.id)).toEqual([marked, linked]);
  });
});

describe("examples", () => {
  const examplesIn = async (query = "") => (await stream(query)).items.filter((i: any) => i.example);

  it("fill an empty preview, marked, and say so in the answer", async () => {
    const page = await stream("place=people");
    expect(page.examples).toBe(true);
    expect(page.items.length).toBeGreaterThan(8);
    for (const i of page.items) expect(i).toMatchObject({ example: true, canReply: false, first: { author: { address: null } } });
    // Nobody made up is said to be checked, except the one that shows what a tick looks like, and it says so.
    for (const { first } of page.items) if (first.author.verified) expect(first.author.verified).toMatchObject({ team: "map", role: "Example scientist" });
    expect((await examplesIn("view=building")).every((i: any) => i.kind === "build")).toBe(true);
    const official = await examplesIn("view=official");
    expect(official).toHaveLength(1);
    expect(official[0]).toMatchObject({ official: true, canReply: false, first: { author: { verified: { role: "Example scientist" } } } });
  });

  it("pass on a real person's piece by its title and link, and never speak as them", async () => {
    const threads: ThreadView[] = await examplesIn("place=people");
    const whole: Conversation[] = await Promise.all(threads.map(async (t) => (await open(as(null), { params: { threadId: t.id } })).json()));
    const authors = whole.flatMap((c) => c.posts).flatMap((p) => ("author" in p ? p.author.name : []));
    expect(new Set(EXAMPLE_PEOPLE.map((p) => p.id)).size).toBe(EXAMPLE_PEOPLE.length);
    for (const { name, role, page, piece } of EXAMPLE_PEOPLE) {
      for (const link of [page, piece.url]) expect(link).toMatch(/^https:\/\/\S+$/);
      // Once, as the first post of a conversation, with what it is called and who made it.
      const shares = threads.filter((t) => t.first?.comment.includes(piece.url));
      expect(shares).toHaveLength(1);
      const [{ first, official }] = shares;
      if (!first) throw new Error("A share has a first post.");
      expect(first.comment).toContain(piece.title);
      expect(first.comment).toContain(`${name}, ${role}`);
      // A bear shares it, without a tick, and it is not put among what is official.
      expect(first.author).toMatchObject({ address: null, verified: null });
      expect(official).toBe(false);
      // The link stands last, as people paste one. A video then plays in place, and its link is not written out as well.
      expect(first.comment.endsWith(`\n${piece.url}`)).toBe(true);
      const { media, text } = mediaIn(first.comment);
      if (piece.url.includes("youtube.com/watch")) expect({ media, link: text.includes(piece.url) }).toEqual({ media: { url: piece.url, site: null }, link: false });
      else expect({ media, link: text.includes(piece.url) }).toEqual({ media: null, link: true });
      // Nobody real has an account here, or a line of their own.
      expect(authors.filter((author) => author.includes(name))).toEqual([]);
    }
    // And on the live site none of them is named at all.
    process.env.VERCEL_ENV = "production";
    const live = JSON.stringify([await stream(""), await stream("place=people")]);
    for (const { name } of EXAMPLE_PEOPLE) expect(live).not.toContain(name);
  });

  it("pass on an organisation's post from X or LinkedIn by its link alone, and open it in that site's own frame", async () => {
    const threads: ThreadView[] = await examplesIn("place=people");
    const links = Object.values<string>(PASSED_ON);
    expect(new Set(links).size).toBe(links.length);
    for (const url of links) {
      const shares = threads.filter((t) => t.first?.comment.includes(url));
      expect(shares).toHaveLength(1);
      const [{ first, official }] = shares;
      if (!first) throw new Error("A share has a first post.");
      // A bear passes it on, without a tick, and it is not put among what is official.
      expect(first.author).toMatchObject({ address: null, verified: null });
      expect(official).toBe(false);
      // The link stands last and is all there is of the post. Its card opens it, so the link is not written out as well.
      expect(first.comment.endsWith(`\n${url}`)).toBe(true);
      const { media, text } = mediaIn(first.comment);
      expect(media).toMatchObject({ url, opens: true });
      expect(text).not.toContain("https:");
    }
    // And on the live site none of them shows.
    process.env.VERCEL_ENV = "production";
    const live = JSON.stringify([await stream(""), await stream("place=people")]);
    for (const url of links) expect(live).not.toContain(url);
  });

  it("lead a preview's timeline with a post from X and then one from LinkedIn, at any hour of the day", () => {
    for (const hour of [0, 5, 11, 17, 23]) {
      jest.useFakeTimers().setSystemTime(Date.UTC(2027, 0, 4, hour, 40));
      const [first, second] = topFirst(examplePage({}).items) as ThreadView[];
      expect([hour, first.first?.comment.endsWith(PASSED_ON.ships), second.first?.comment.endsWith(PASSED_ON.power)]).toEqual([hour, true, true]);
    }
    jest.useRealTimers();
  });

  it("come once each, among the real news, however far you scroll", async () => {
    const seen: string[] = [];
    let before = "";
    do {
      const page = await stream(before && `before=${before}`);
      seen.push(...page.items.map((i: any) => i.id ?? i.key));
      before = page.next;
    } while (before);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.filter((id) => id.startsWith("example-"))).toHaveLength((await examplesIn("place=people")).length);
  });

  it("never appear on the live site, with or without a database", async () => {
    process.env.VERCEL_ENV = "production";
    expect(await examplesIn()).toEqual([]);
    expect((await stream("")).examples).toBeUndefined();
    expect((await open(as(null), { params: { threadId: "example-1" } })).status).toBe(404);
    delete process.env.DATABASE_URL;
    expect(await examplesIn()).toEqual([]);
  });

  it("go away with the first real post", async () => {
    expect((await open(as(null), { params: { threadId: "example-1" } })).status).toBe(200);
    thread(1, PLAIN, true);
    expect(await examplesIn()).toEqual([]);
    expect((await stream("place=people")).items).toHaveLength(1);
    expect((await open(as(null), { params: { threadId: "example-1" } })).status).toBe(404);
  });

  it("cannot be answered, reacted to or found, and leave nothing in the database", async () => {
    expect((await say(EXPERT, "example-1")).status).toBe(404);
    expect((await react(as(PLAIN, { target: "example-1-0", emoji: "👍", on: true }))).status).toBe(404);
    const found = await (await search(as(null, undefined, "http://localhost/api/search?q=thermometer"))).json();
    expect(found.found).toEqual([]);
    expect([...db.thread.rows, ...db.post.rows, ...db.reaction.rows]).toEqual([]);
  });

  it("stand in when there is no database, or it does not answer, and point only at real news, accounts and pieces", async () => {
    delete process.env.DATABASE_URL;
    const { items } = await stream("");
    const news = items.filter((i: any) => i.type === "update");
    expect(news.length).toBeGreaterThan(2);
    const talk = items.filter((i: any) => i.type === "thread");
    const known = [...STORIES.flatMap((s) => Object.values(teamOf(s.id).socials ?? {})), ...EXAMPLE_PEOPLE.map((p) => p.piece.url), ...Object.values<string>(PASSED_ON)];
    for (const url of talk.flatMap((t: any) => t.first.comment.match(/https:\S+/g) ?? [])) expect(url.includes("youtube.com/watch") || known.includes(url)).toBe(true);

    process.env.DATABASE_URL = "mongodb://test";
    const find = jest.spyOn(db.thread, "findMany").mockRejectedValue(new Error("Server selection timeout"));
    expect((await stream("")).examples).toBe(true);
    expect((await (await about(as(null, undefined, `http://localhost/api?about=${NEWS}`))).json()).item).toMatchObject({ key: NEWS, canReply: false });
    // It does not ask again straight away.
    find.mockClear();
    expect((await stream("")).examples).toBe(true);
    expect(find).not.toHaveBeenCalled();
    find.mockRestore();
  });
});
