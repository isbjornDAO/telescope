import { afterAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest } from "next/server";

const WALLET = "0xAbCdef0000000000000000000000000000000001";
const DISCORD = "424242424242424242";
const person = { address: WALLET, discordId: DISCORD as string | null, username: "ana", handle: "ana", xp: 5, coins: 1, level: 1, badges: [] };
let found: typeof person | null = person;

jest.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: async () => found, findFirst: async () => found, findMany: async () => (found ? [found] : []) } },
}));

import { authorsOf } from "@/lib/forum/authors";
import { GET as stats } from "@/app/api/users/[address]/stats/route";
import { GET as picture } from "@/app/api/users/[address]/picture/route";

const PICTURE = `/api/users/${WALLET.toLowerCase()}/picture`;
const params = { params: { address: WALLET } };
const req = () => new NextRequest("http://localhost/api");
const realFetch = global.fetch;
const fetched: string[] = [];
let answer: () => Response;

beforeEach(() => {
  found = person;
  fetched.length = 0;
  answer = () => new Response("bytes", { headers: { "Content-Type": "image/png", "X-Discord": DISCORD } });
  global.fetch = (async (url: string) => {
    fetched.push(String(url));
    return String(url).includes("/api/v10/") ? Response.json({ id: DISCORD, avatar: "abc" }) : answer();
  }) as never;
});
afterAll(() => {
  global.fetch = realFetch;
});

it("stats point at our own picture link and never carry the Discord id", async () => {
  const body = await (await stats(req(), params)).json();
  expect(body.avatar).toBe(PICTURE);
  expect(JSON.stringify(body)).not.toContain(DISCORD);
});

it("a signed post carries the same link", async () => {
  const author = (await authorsOf([{ walletAddress: WALLET, anonymous: false }]))({ walletAddress: WALLET, anonymous: false });
  expect(author.avatar).toBe(PICTURE);
  expect(JSON.stringify(author)).not.toContain(DISCORD);
});

describe("the picture itself", () => {
  it("comes through us, with nothing that names the account", async () => {
    const res = await picture(req(), params);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("bytes");
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(JSON.stringify(Array.from(res.headers))).not.toContain(DISCORD);
    expect(fetched.at(-1)).toContain("https://cdn.discordapp.com/");
  });

  it("is not there without Discord, for an unknown wallet or for a bad address", async () => {
    found = { ...person, discordId: null };
    expect((await picture(req(), params)).status).toBe(404);
    found = null;
    expect((await picture(req(), params)).status).toBe(404);
    expect((await picture(req(), { params: { address: "../x" } })).status).toBe(404);
    expect(fetched).toEqual([]);
  });

  it("only ever passes on a picture", async () => {
    answer = () => new Response("<script>", { headers: { "Content-Type": "text/html" } });
    expect((await picture(req(), params)).status).toBe(404);
    answer = () => new Response("gone", { status: 404 });
    expect((await picture(req(), params)).status).toBe(404);
  });
});
