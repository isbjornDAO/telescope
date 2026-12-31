import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { forumDb, newId } from "./fake-db";

const db = forumDb();
jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-ring-tests-only";

import { examplePage } from "@/lib/forum/examples";
import type { PostView, ThreadView } from "@/lib/forum/types";
import { medalsFrom, ringOf } from "@/lib/trophies";

const ANA = "0x00000000000000000000000000000000000000aa";
const BEN = "0x00000000000000000000000000000000000000bb";
const NOBODY = { name: "Anonymous", address: null, avatar: null, level: null, verified: null, badges: [], trophies: null };

function thread(at: number, posts: object[]) {
  const id = newId();
  const when = new Date(Date.UTC(2026, 11, 30, 10, at));
  db.thread.rows.push({ id, boardId: "b1", subject: null, bumpedAt: when, createdAt: when, replyCount: 0, audience: null, ownerAddress: ANA, about: null });
  posts.forEach((p, i) => db.post.rows.push({ id: newId(), threadId: id, comment: `post ${at}.${i}`, imageHash: null, walletAddress: ANA, posterId: "abcd1234", isOp: i === 0, anonymous: false, audience: null, createdAt: new Date(+when + i), ...p }));
}

/** The stream with nothing remembered from the test before: the count of everyone is kept for ten minutes. */
async function firsts(): Promise<PostView[]> {
  jest.resetModules();
  const { streamPage } = await import("@/lib/forum/stream");
  const { items } = await streamPage({ viewer: {}, limit: 40 });
  // The teams' own news comes in the same stream. It is not a person's.
  return items.flatMap((item) => (item.type === "thread" && item.first ? [item.first] : []));
}

beforeEach(() => {
  for (const t of ["board", "thread", "post", "user"] as const) db[t].rows.length = 0;
  db.board.rows.push({ id: "b1", name: "energy", title: "Energy", audience: null });
  const person = { username: null, discordId: null, level: 1, crewMemberships: [] };
  db.user.rows.push({ ...person, id: "u1", address: ANA, handle: "ana" }, { ...person, id: "u2", address: BEN, handle: "ben" });
  // Ana joins five conversations by name, which takes bronze, and one without her name. Ben signs one and hides one.
  for (let at = 1; at <= 5; at++) thread(at, [{}]);
  thread(6, [{ anonymous: true }]);
  thread(7, [{ walletAddress: BEN }]);
  thread(8, [{ walletAddress: BEN, anonymous: true }]);
});
afterEach(() => void jest.restoreAllMocks());

it("puts a person's medals beside what they signed, and nothing beside what they did not", async () => {
  const [bensHidden, bens, anasHidden, ...anas] = await firsts();
  expect(anas).toHaveLength(5);
  for (const post of anas) expect(post.author).toMatchObject({ name: "ana", trophies: { best: "bronze", won: 1, counts: [0, 0, 0, 5, 0, 0] } });
  expect(bens.author).toMatchObject({ name: "ben", trophies: { best: null, won: 0, counts: [0, 0, 0, 1, 0, 0] } });
  // Whoever wrote it, a post without a name looks the same: no ring to tell a regular from a newcomer.
  expect(anasHidden.author).toEqual(NOBODY);
  expect(bensHidden.author).toEqual(NOBODY);
});

it("still reads when the medals cannot be counted", async () => {
  jest.spyOn(db.proof, "findMany").mockRejectedValue(new Error("The database is away") as never);
  const told = jest.spyOn(console, "error").mockImplementation(() => {});
  const posts = await firsts();
  expect(posts).toHaveLength(8);
  expect(posts.map((p) => p.author.trophies)).toEqual(Array(8).fill(null));
  expect(posts.filter((p) => p.author.name === "ana")).toHaveLength(5);
  expect(told).toHaveBeenCalled();
});

it("does not hold the stream up for a count that is slow", async () => {
  jest.spyOn(db.proof, "findMany").mockReturnValue(new Promise(() => {}) as never);
  jest.useFakeTimers();
  try {
    const reading = firsts();
    await jest.advanceTimersByTimeAsync(1500);
    const posts = await reading;
    expect(posts).toHaveLength(8);
    expect(posts.every((p) => p.author.trophies === null)).toBe(true);
  } finally {
    jest.useRealTimers();
  }
});

it("gives a verified person the blue ring, everyone else their best medal, and a newcomer none", () => {
  expect(ringOf({ team: "map" }, ["gold", null])).toBe("verified");
  expect(ringOf(null, ["bronze", "gold", "silver", null, null, null])).toBe("gold");
  expect(ringOf(null, medalsFrom([0, 3, 0, 5, 0, 0]).medals)).toBe("silver");
  expect(ringOf(null, medalsFrom([0, 0, 0, 4, 0, 1]).medals)).toBeUndefined();
  expect(ringOf(null, undefined)).toBeUndefined();
  expect(medalsFrom([])).toEqual({ medals: Array(6).fill(null), counts: Array(6).fill(0), best: null, won: 0 });
});

it("draws the same ring on every other face, whatever case the address comes in", async () => {
  const CAT = "0x00000000000000000000000000000000000000Cc";
  const STRANGER = "0x00000000000000000000000000000000000000dd";
  db.user.rows.push({ id: "u3", address: CAT, handle: "cat", username: null, discordId: null, level: 1, verifiedTeam: "map" });
  jest.resetModules();
  const { ringsOf } = await import("@/lib/forum/authors");
  const ring = await ringsOf([ANA.toUpperCase().replace("0X", "0x"), BEN, CAT.toLowerCase(), STRANGER, null, undefined]);
  expect(ring(ANA)).toBe("bronze");
  expect(ring(BEN)).toBeUndefined();
  expect(ring(CAT)).toBe("verified");
  for (const nobody of [STRANGER, null, undefined, ""]) expect(ring(nobody)).toBeUndefined();
  // Nobody asked for, nothing looked up.
  const asked = jest.spyOn(db.user, "findMany");
  expect((await ringsOf([null, undefined]))(ANA)).toBeUndefined();
  expect(asked).not.toHaveBeenCalled();
});

it("rings a signed line of live chat and never a nameless one", async () => {
  db.chatMessage.rows.length = 0;
  const line = (ago: number, anonymous: boolean) => db.chatMessage.rows.push({ id: newId(), room: "guide", address: ANA, text: `said ${ago}`, anonymous, removed: false, createdAt: new Date(Date.now() - ago) });
  line(9000, false);
  line(8000, true);
  jest.resetModules();
  const { readChat } = await import("@/lib/forum/chat");
  const [signed, hidden] = await readChat("guide");
  expect(signed).toMatchObject({ author: { name: "ana", address: ANA }, ring: "bronze" });
  // The same person without their name: no address, and no ring to tell a regular from a newcomer.
  expect(hidden.author).toEqual({ name: "Anonymous", address: null, avatar: null, verified: null });
  expect(hidden.ring).toBeUndefined();
});

it("rings the people who run a community, and the examples that stand in for them", async () => {
  db.boardMember.rows.length = 0;
  db.boardMember.rows.push({ id: newId(), board: "energy", address: ANA, mod: true, asked: false, createdAt: new Date(1) }, { id: newId(), board: "energy", address: BEN, mod: true, asked: false, createdAt: new Date(2) });
  jest.resetModules();
  const { communities } = await import("@/lib/forum/communities");
  const energy = (await communities(null)).find((c) => c.name === "energy")!;
  expect(energy.mods).toEqual([{ address: ANA, name: "ana", avatar: null, ring: "bronze" }, { address: BEN, name: "ben", avatar: null, ring: undefined }]);
  const { EXAMPLE_OPS } = await import("@/lib/forum/examples");
  expect(EXAMPLE_OPS.map((p) => p.ring)).toContain("verified");
  expect(EXAMPLE_OPS.every((p) => p.address.startsWith("example-"))).toBe(true);
});

it("shows every ring on an empty preview, on made-up bears only", () => {
  const authors = examplePage({ place: "people" }).items.flatMap((item) => [(item as ThreadView).first!, ...(item as ThreadView).latest].map((p) => p.author));
  expect(authors.every((a) => a.address === null && a.trophies)).toBe(true);
  expect(new Set(authors.map((a) => ringOf(a.verified, a.trophies?.medals)))).toEqual(new Set(["gold", "silver", "bronze", "verified", undefined]));
});
