import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";

const AUTHOR = "0x00000000000000000000000000000000000000aa";
const READER = "0x00000000000000000000000000000000000000bb";
const ANCHORS = { kind: "attributes", require: [{ attr: "nodeType", atLeast: "ANCHOR" }] };

const at = new Date("2026-01-01T00:00:00Z");
const post = (id: string, extra: object = {}) => ({
  id, threadId: "t1", comment: `text-${id}`, imageHash: null, walletAddress: AUTHOR,
  anonymous: false, posterId: "abcd1234", isOp: false, createdAt: at, audience: null, ...extra,
});
const board = { id: "b1", name: "gen", title: "General", audience: null };
const threadRow = (op: object) => ({
  id: "t1", subject: "s", bumpedAt: at, createdAt: at, replyCount: 5, audience: null,
  ownerAddress: AUTHOR, board, posts: [op],
});

let threads: any[] = [];
let posts: any[] = [];

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/discord/notify", () => ({ notifyNewThread: async () => {} }));
jest.mock("@/lib/prisma", () => {
  const prisma = {
    board: { findUnique: async () => board },
    thread: { count: async () => threads.length, findMany: async () => threads },
    user: { findMany: async () => [], findUnique: async () => null, findFirst: async () => null },
    post: {
      findMany: async ({ where, take }: any) =>
        posts.filter((p) => where.anonymous === undefined || p.anonymous === where.anonymous).slice(0, take),
    },
  };
  return { __esModule: true, default: prisma, prisma };
});

process.env.WORLD_ENCRYPTION_KEY = "test-key-for-forum-privacy-tests-only";

import { parseAudience } from "@/lib/world/audience";
import { setSession } from "@/lib/world/session";
import { GET as trending } from "@/app/api/forum/trending/route";
import { GET as feed } from "@/app/api/forum/feed/route";
import { GET as boardThreads } from "@/app/api/forum/boards/[boardName]/threads/route";
import { GET as forumPosts } from "@/app/api/users/[address]/forum-posts/route";

function request(address?: string) {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest("http://localhost/api/forum", { headers });
}

beforeEach(() => {
  threads = [];
  posts = [];
});

it("uses a policy the parser recognises as restricted", () => {
  expect(parseAudience(ANCHORS)).not.toEqual({ kind: "everyone" });
});

describe.each([
  ["trending", (req: NextRequest) => trending(req)],
  ["a board", (req: NextRequest) => boardThreads(req, { params: { boardName: "gen" } })],
] as [string, (req: NextRequest) => Promise<Response>][])("the thread list on %s", (_name, list) => {
  it("does not carry an anonymous author's wallet", async () => {
    threads = [threadRow(post("op", { anonymous: true }))];
    const body = await (await list(request())).text();
    expect(body).toContain("text-op");
    expect(body).not.toContain(AUTHOR);
  });

  it("keeps a named author's wallet", async () => {
    threads = [threadRow(post("op"))];
    const [thread] = await (await list(request())).json();
    expect(thread.posts[0].walletAddress).toBe(AUTHOR);
  });
});

describe("feed reply previews", () => {
  beforeEach(() => {
    threads = [threadRow(post("op"))];
    posts = [post("r4", { audience: ANCHORS }), post("r3"), post("r2"), post("r1")]; // newest first
  });
  const previews = async (address?: string) =>
    (await (await feed(request(address))).json()).threads[0].previewReplies.map((r: any) => r.id);

  it("skip a reply the reader is not allowed to open", async () => {
    expect(await previews()).toEqual(["r2", "r3"]);
  });

  it("still show it to its author", async () => {
    expect(await previews(AUTHOR)).toEqual(["r3", "r4"]);
  });
});

describe("a wallet's post history", () => {
  const history = async (address?: string) =>
    (await (await forumPosts(request(address), { params: { address: AUTHOR } })).json()).map((p: any) => p.id);
  beforeEach(() => {
    const thread = threadRow(post("op"));
    posts = [post("open"), post("anon", { anonymous: true }), post("anchors", { audience: ANCHORS })].map((p) => ({ ...p, thread }));
  });

  it("shows others only named posts they may open", async () => {
    expect(await history()).toEqual(["open"]);
    expect(await history(READER)).toEqual(["open"]);
  });

  it("shows the author everything", async () => {
    expect(await history(AUTHOR)).toEqual(["open", "anon", "anchors"]);
  });
});
