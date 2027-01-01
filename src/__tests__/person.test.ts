import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { forumDb, newId } from "./fake-db";

const db = forumDb();

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-forum-tests-only";

import { communitiesOf, eventsBy } from "@/lib/forum/person";
import { setSession } from "@/lib/world/session";
import { GET as feed } from "@/app/api/forum/feed/route";
import { GET as comments } from "@/app/api/users/[address]/comments/route";

const ANA = "0x00000000000000000000000000000000000000aA";
const BEN = "0x00000000000000000000000000000000000000bb"; // An elder.
const CAT = "0x00000000000000000000000000000000000000cc";
const ELDERS = { kind: "attributes", require: [{ attr: "nodeType", atLeast: "ELDER" }] };
const NEWS = "news:ember:singapore-and-the-electrotech-revolution";
const minute = (n: number) => new Date(Date.UTC(2026, 11, 30, 10, n));

function as(address: string | null, url: string) {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest(url, { headers });
}

type Fields = Record<string, unknown>;
const signed = (who: string, more: Fields = {}) => ({ walletAddress: who, anonymous: false, ...more });
const unsigned = (who: string, more: Fields = {}) => ({ walletAddress: who, anonymous: true, isOp: false, ...more });

/** A conversation whose first post belongs to whoever is first in the list. */
function thread(at: number, posts: Fields[], fields: Fields = {}) {
  const id = newId();
  db.thread.rows.push({ id, boardId: "b1", subject: null, bumpedAt: minute(at), createdAt: minute(at), replyCount: 0, audience: null, ownerAddress: posts[0].walletAddress, about: null, kind: null, deleted: false, ...fields });
  posts.forEach((p, i) =>
    db.post.rows.push({ id: newId(), threadId: id, comment: `said ${at}.${i}`, imageHash: null, posterId: "abcd1234", isOp: i === 0, audience: null, removed: null, replyTo: null, createdAt: new Date(+minute(at) + i * 1000), ...p })
  );
  return id;
}

const postsOf = async (by: string, reader: string | null = null, more = "") => (await feed(as(reader, `http://localhost/api/forum/feed?by=${encodeURIComponent(by)}${more}`))).json();
const commentsOf = async (by: string, reader: string | null = null, more = "") => (await comments(as(reader, `http://localhost/api?x=1${more}`), { params: { address: by } })).json();
const starts = async (by: string, reader: string | null = null) => (await postsOf(by, reader)).items.map((t: any) => t.first.comment);
const replies = async (by: string, reader: string | null = null) => (await commentsOf(by, reader)).items.map((c: any) => c.comment);

/** Everything a profile shows from Community, to one reader. */
const all = async (by: string, reader: string | null = null) => ({ posts: await postsOf(by, reader), comments: await commentsOf(by, reader), communities: await communitiesOf(by), events: await eventsBy(by) });

beforeEach(() => {
  process.env.DATABASE_URL = "mongodb://test";
  for (const t of ["board", "thread", "post", "reaction", "user", "boardMember", "liveEvent"] as const) db[t].rows.length = 0;
  db.board.rows.push({ id: "b1", name: "energy", title: "Energy", audience: null }, { id: "b2", name: "oceans", title: "Oceans", audience: null }, { id: "b3", name: "defi", title: "DeFi", audience: null }, { id: "b4", name: "gov", title: "Policy", audience: ELDERS });
  const person = { username: null, discordId: null, level: 3, nodeType: "NODE", crewMemberships: [] };
  db.user.rows.push({ ...person, id: "u1", address: ANA.toLowerCase(), handle: "ana" }, { ...person, id: "u2", address: BEN, handle: "ben", nodeType: "ELDER" }, { ...person, id: "u3", address: CAT, handle: "cat" });
});
afterEach(() => {
  delete process.env.VERCEL_ENV;
});

describe("what a person posted", () => {
  it("lists the conversations they started under their name, newest first, as whole posts", async () => {
    thread(1, [signed(ANA)]);
    thread(2, [signed(BEN), signed(ANA)]);
    const id = thread(3, [signed(ANA), signed(BEN)]);
    const { items } = await postsOf(ANA);
    expect(items.map((t: any) => t.first.comment)).toEqual(["said 3.0", "said 1.0"]);
    expect(items[0]).toMatchObject({ type: "thread", id, posts: 2, first: { author: { name: "ana", address: ANA.toLowerCase() } }, latest: [{ comment: "said 3.1" }], canReply: true });
    expect(await replies(ANA)).toEqual(["said 2.1"]);
  });

  it("never lists an anonymous post, to anyone, and a signed reply under one looks like any other reply", async () => {
    // The same words once under Ana's own anonymous post and once under Cat's. Older rows marked the first kind.
    const under = async (owner: string, isOp: boolean) => {
      db.thread.rows.length = db.post.rows.length = 0;
      thread(1, [unsigned(owner, { comment: "a secret" }), signed(ANA, { isOp, comment: "me too" }), unsigned(ANA, { comment: "another secret" })]);
      const seen = [];
      for (const reader of [null, ANA, BEN, CAT]) {
        const { posts, comments: said } = await all(ANA, reader);
        expect(posts.items).toEqual([]);
        expect(said.items.map((c: any) => c.comment)).toEqual(["me too"]);
        expect(JSON.stringify([posts, said])).not.toMatch(/another secret|starter|isOp|owner|anonymous/i);
        seen.push(said.items.map(({ id: _id, threadId: _thread, ...rest }: any) => rest));
      }
      return seen;
    };
    const elsewhere = await under(CAT, false);
    expect(await under(ANA, false)).toEqual(elsewhere);
    expect(await under(ANA, true)).toEqual(elsewhere);
  });

  it("gives the same answer before and after they write something anonymously", async () => {
    const id = thread(1, [signed(ANA)]);
    const other = thread(2, [signed(BEN), signed(ANA)]);
    const before = await all(ANA);
    thread(5, [unsigned(ANA)], { boardId: "b2", subject: "Who wrote this" });
    db.liveEvent.rows.push({ id: newId(), threadId: thread(6, [unsigned(ANA)]), createdBy: ANA, cancelled: false, startsAt: new Date(), endsAt: new Date(), title: "Quiet", text: "" });
    const after = await all(ANA);
    expect(after).toEqual(before);
    // Not in how much there is to load either.
    expect(after.posts.next).toBeNull();
    expect(db.post.rows.filter((p) => p.threadId === id || p.threadId === other)).toHaveLength(3);
  });

  it("keeps a smaller audience's posts with that audience, at every level", async () => {
    thread(1, [signed(ANA)]);
    thread(2, [signed(ANA)], { boardId: "b4" });
    thread(3, [signed(ANA)], { audience: ELDERS });
    thread(4, [signed(ANA, { audience: ELDERS })]);
    thread(5, [signed(CAT), signed(ANA)], { audience: ELDERS });
    thread(6, [signed(CAT), signed(ANA, { audience: ELDERS })]);
    thread(7, [signed(CAT), signed(ANA)]);
    for (const reader of [null, CAT]) {
      expect(await starts(ANA, reader)).toEqual(["said 1.0"]);
      // Cat may always open the conversation Cat started, but a closed reply in it stays closed.
      expect(await replies(ANA, reader)).toEqual(["said 7.1"]);
      expect(JSON.stringify(await all(ANA, reader))).not.toMatch(/said [2-6]|withheld|requirement/);
    }
    // An elder may read them, and Ana her own, as long as the conversation itself is open to her.
    for (const reader of [BEN, ANA]) expect(await starts(ANA, reader)).toEqual(["said 4.0", "said 3.0", "said 2.0", "said 1.0"]);
    expect(await replies(ANA, BEN)).toEqual(["said 7.1", "said 6.1", "said 5.1"]);
    expect(await replies(ANA, ANA)).toEqual(["said 7.1", "said 6.1"]);
    const [open, closed] = (await commentsOf(ANA, BEN)).items;
    expect([open.audienceLabel, closed.audienceLabel]).toEqual([null, "Elders"]);
  });

  it("drops what was deleted or taken down, in a hidden conversation or on a retired board", async () => {
    thread(1, [signed(ANA, { removed: "author", comment: "" })]);
    thread(2, [signed(ANA, { removed: "moderator" }), signed(ANA, { removed: "moderator" })]);
    thread(3, [signed(ANA), signed(ANA)], { deleted: true });
    thread(4, [signed(ANA), signed(ANA)], { boardId: "b3" });
    for (const reader of [null, ANA]) expect(await all(ANA, reader)).toEqual({ posts: { items: [], next: null }, comments: { items: [], next: null }, communities: [], events: [] });
  });

  it("asks the database nothing about `removed`, which MongoDB does not keep on a post nobody took back", async () => {
    // There a question like "not removed" finds no post at all, and every profile came up empty. So it is dropped after reading.
    thread(1, [signed(ANA, { removed: undefined }), signed(BEN)]);
    thread(2, [signed(BEN), signed(ANA, { removed: undefined })]);
    const spies = (["findMany", "findFirst", "count"] as const).map((ask) => jest.spyOn(db.post, ask));
    const shown = await all(ANA);
    const asked = spies.flatMap((spy) => spy.mock.calls.map(([query]) => query?.where));
    spies.forEach((spy) => spy.mockRestore());
    expect(shown.posts.items.map((t: { first: { comment: string } }) => t.first.comment)).toEqual(["said 1.0"]);
    expect(shown.comments.items.map((c: { comment: string }) => c.comment)).toEqual(["said 2.1"]);
    expect(shown.communities).toEqual([{ name: "energy", mod: false }]);
    expect(asked.length).toBeGreaterThan(3);
    expect(JSON.stringify(asked)).not.toContain("removed");
  });

  it("does not mind the letter case of the address, in the link or in older posts", async () => {
    thread(1, [signed(ANA.toLowerCase())]);
    thread(2, [signed(ANA.toUpperCase().replace("0X", "0x"))]);
    thread(3, [unsigned(ANA)]);
    for (const by of [ANA, ANA.toLowerCase(), ANA.toUpperCase().replace("0X", "0x")]) expect(await starts(by)).toEqual(["said 2.0", "said 1.0"]);
  });

  it("finds nobody for anything that is not an address, and never falls back to everyone", async () => {
    thread(1, [signed(ANA)]);
    for (const by of ["", "ana", ".*", "0x", "0x.{40}", `${ANA}|${BEN}`, "example-pip", CAT]) expect(await postsOf(by)).toEqual({ items: [], next: null });
    for (const by of ["ana", ".*", CAT]) expect(await commentsOf(by)).toEqual({ items: [], next: null });
  });

  it("stands alone: another filter beside it opens nothing more", async () => {
    thread(1, [signed(ANA)]);
    thread(2, [signed(BEN)]);
    thread(3, [unsigned(ANA)]);
    thread(4, [signed(ANA, { audience: ELDERS })]);
    const alone = await postsOf(ANA);
    expect(alone.items).toHaveLength(1);
    for (const more of ["&view=official", "&view=building", "&place=news", "&place=experts", "&sort=busy", "&team=ember", "&board=energy", "&kind=build"]) expect(await postsOf(ANA, null, more)).toEqual(alone);
  });

  it("shows each one once, page by page, and a page never gives a hidden one away", async () => {
    for (let i = 0; i < 59; i++) thread(i, [i % 5 ? unsigned(ANA) : signed(ANA, i % 2 ? { audience: ELDERS } : {}), signed(ANA)]);
    const walk = async (ask: typeof postsOf, reader: string | null) => {
      const seen: any[] = [];
      let more = "";
      do {
        const page = await ask(ANA, reader, more);
        // Every page but an empty last one is full, whatever was left out of it.
        if (page.next) expect(page.items).toHaveLength(10);
        seen.push(...page.items);
        more = page.next && `&before=${encodeURIComponent(page.next)}`;
      } while (more);
      return seen;
    };
    expect((await walk(postsOf, null)).map((t) => t.first.comment)).toEqual([50, 40, 30, 20, 10, 0].map((n) => `said ${n}.0`));
    expect(await walk(postsOf, BEN)).toHaveLength(12);
    const said = await walk(commentsOf, null);
    expect(said.map((c) => c.comment)).toEqual(Array.from({ length: 59 }, (_, i) => `said ${58 - i}.1`));
    expect(new Set(said.map((c) => c.id)).size).toBe(59);
  });
});

describe("what a person said in reply", () => {
  it("counts talk under a team's news as a comment, and names the conversation only as far as the reader may see", async () => {
    thread(1, [signed(ANA)], { about: NEWS, subject: "Singapore and the electrotech revolution" });
    thread(2, [unsigned(CAT, { comment: "Is it warm where you are?" }), signed(ANA)], { boardId: "b2" });
    thread(3, [signed(CAT, { audience: ELDERS, comment: "for elders" }), signed(ANA)]);
    thread(4, [signed(CAT, { removed: "author", comment: "" }), signed(ANA)]);
    const titles = async (reader: string | null) => (await commentsOf(ANA, reader)).items.map((c: any) => [c.board, c.title]);
    expect(await titles(null)).toEqual([["energy", null], ["energy", null], ["oceans", "Is it warm where you are?"], ["energy", "Singapore and the electrotech revolution"]]);
    expect((await titles(BEN))[1]).toEqual(["energy", "for elders"]);
    expect(await starts(ANA)).toEqual([]);
  });
});

describe("the communities on a profile", () => {
  it("are the ones they run and where they spoke openly under their name, never the ones they joined", async () => {
    db.board.rows.push({ id: "b5", name: "air", title: "Air", audience: null }, { id: "b6", name: "tech", title: "Tech", audience: null });
    db.boardMember.rows.push({ board: "wildlife", address: ANA.toLowerCase(), mod: true }, { board: "forests", address: ANA.toLowerCase(), mod: false }, { board: "bridge", address: ANA.toLowerCase(), mod: false, asked: true });
    thread(1, [signed(ANA)]);
    thread(2, [signed(CAT), signed(ANA)], { boardId: "b2" });
    thread(3, [unsigned(ANA)], { boardId: "b5" });
    thread(4, [signed(ANA, { audience: ELDERS })], { boardId: "b6" });
    thread(5, [signed(ANA)], { boardId: "b4" });
    expect(await communitiesOf(ANA)).toEqual([{ name: "wildlife", mod: true }, { name: "oceans", mod: false }, { name: "energy", mod: false }]);
    expect(await communitiesOf(CAT)).toEqual([{ name: "oceans", mod: false }]);
  });
});

describe("the events on a profile", () => {
  it("are the live events they opened under their name and that are still on the calendar", async () => {
    const event = (title: string, who: string, posts: Fields[], more: Fields = {}) =>
      db.liveEvent.rows.push({ id: newId(), title, text: "Ask us", threadId: thread(1, posts), createdBy: who, cancelled: false, startsAt: new Date(), endsAt: new Date(Date.now() + 3_600_000), guest: null, team: "ember", streamUrl: null, ...more });
    event("Ask Ana", ANA, [signed(ANA)]);
    event("Called off", ANA, [signed(ANA)], { cancelled: true });
    event("Long ago", ANA, [signed(ANA)], { endsAt: new Date(Date.now() - 90 * 86_400_000) });
    event("Taken back", ANA, [signed(ANA, { removed: "author" })]);
    event("Ask Ben", BEN, [signed(BEN), signed(ANA)]);
    const events = await eventsBy(ANA.toUpperCase().replace("0X", "0x"));
    expect(events.map((e) => e.title)).toEqual(["Ask Ana"]);
    expect(events[0]).not.toHaveProperty("createdBy");
  });
});
