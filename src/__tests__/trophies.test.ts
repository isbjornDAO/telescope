import { expect, it, jest } from "@jest/globals";
import { table } from "./fake-db";

const board = { name: "oceans", audience: null };
const thread = (id: string, more = {}) => ({ id, deleted: false, audience: null, ownerAddress: null, board, ...more });
const post = (walletAddress: string, t: object & { id: string }, more = {}) => ({ id: Math.random().toString(), walletAddress, anonymous: false, removed: null, audience: null, thread: t, threadId: t.id, ...more });
const ANA = "0xAAA";
const past = new Date(0);
const db: any = {
  user: table(Array.from({ length: 40 }, (_, i) => ({ id: `u${i}`, address: i === 1 ? "0xAaa" : `0x${i}` }))),
  impactEntry: table([{ ownerId: "u1", check: "in" }, { ownerId: "u1", check: "waiting" }]),
  builderProject: table([{ ownerId: "u1" }, { ownerId: "u1" }, { ownerId: "u1" }, { ownerId: "u2" }]),
  proof: table([{ userId: "u1", verified: false }]),
  post: table([
    ...["a", "b", "c", "d"].map((t) => post(ANA, thread(t))),
    post("0xaaa", thread("e")), post(ANA, thread("e")),
    post(ANA, thread("f"), { anonymous: true }), post(ANA, thread("g"), { removed: "moderator" }), post(ANA, thread("h", { deleted: true })),
    post("0xbbb", thread("a")),
  ]),
  liveEvent: table([
    { createdBy: ANA, threadId: "a", cancelled: false, endsAt: past },
    { createdBy: ANA, threadId: "f", cancelled: false, endsAt: past },
    { createdBy: ANA, threadId: "b", cancelled: false, endsAt: new Date(Date.now() + 1e6) },
  ]),
  userBadge: table([{ userId: "u1", badge: { name: "Here in May 2026" } }, { userId: "u1", badge: { name: "Competitor" } }]),
};
jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-trophy-tests-only";

import { ENOUGH, nextMedal, trophiesOf } from "@/lib/trophies";
import { medalsOf, trophiesFor } from "@/lib/trophies-db";

it("counts only checked work and what somebody said in the open under their name", async () => {
  const got = Object.fromEntries((await trophiesFor({ id: "u1", address: "0xaaa" })).map((t) => [t.id, t]));
  expect(got.result).toMatchObject({ count: 1, medal: "bronze" });
  expect(got.builder).toMatchObject({ count: 3, medal: "silver", share: 3 });
  expect(got.published).toMatchObject({ count: 0, medal: null, share: null });
  // Five conversations: not the anonymous one, the one taken down or the deleted one.
  expect(got.talk).toMatchObject({ count: 5, medal: "bronze" });
  // The event whose post was anonymous stays a secret.
  expect(got.host).toMatchObject({ count: 1, medal: "bronze" });
  expect(got.regular).toMatchObject({ count: 1, medal: null });
});

it("says how rare a medal is only once there are enough members", () => {
  const none = { result: 0, builder: 1, published: 0, talk: 0, host: 0, regular: 0 };
  const all = { result: [], builder: [1, 1, 3, 6], published: [], talk: [], host: [], regular: [] };
  const builder = (members: number) => trophiesOf(none, all, members).find((t) => t.id === "builder")!;
  expect(builder(ENOUGH).share).toBe(20);
  expect(builder(ENOUGH - 1).share).toBeNull();
  expect(nextMedal(builder(50))).toEqual({ medal: "silver", at: 3 });
  expect(nextMedal({ id: "builder", count: 6 })).toBeNull();
});

it("gives the medals of many people at once, and none to somebody without any", async () => {
  const of = await medalsOf(["0xAAA", "0x2", "0xnobody"]);
  expect(of("0xAAA")).toEqual({ medals: ["bronze", "silver", null, "bronze", "bronze", null], counts: [1, 3, 0, 5, 1, 1], best: "silver", won: 4 });
  expect(of("0x2")).toMatchObject({ best: "bronze", won: 1 });
  expect(of("0xnobody")).toMatchObject({ best: null, won: 0 });
});
