import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import type { ReactElement } from "react";

const MEMBER = "0x00000000000000000000000000000000000000bb";
const ADMIN = "0x00000000000000000000000000000000000000cc";
const SECRET_WALLET = "0x5ec2e700000000000000000000000000000000aa";
const SECRET_DISCORD = "424242424242424242";

// Every read returns a private row, so any query that runs shows up in the output.
const calls: string[] = [];
const secretUser = { id: "u1", address: SECRET_WALLET, discordId: SECRET_DISCORD, createdAt: new Date(), xp: 5 };
const rows: Record<string, unknown[]> = {
  user: [secretUser],
  claim: [{ id: "c1", claimedAt: new Date(), user: secretUser, reward: null }],
  project: [{ id: "p1", name: "Listed", description: null, createdAt: new Date() }],
  reward: [{ id: "r1", name: "Badge", xpRequired: 1, totalAvailable: 5, claimed: 1, claims: [{ id: "c1", userId: "u1" }] }],
};
const model = (name: string) => ({
  count: async () => (calls.push(`${name}.count`), 1),
  findMany: async () => (calls.push(`${name}.findMany`), rows[name] ?? []),
  groupBy: async () => (calls.push(`${name}.groupBy`), []),
  findUnique: async ({ where }: any) => (name === "user" ? { id: "me", address: where.address } : null),
  // hasPlatformAdminSession looks the caller up here; unknown wallets have no row.
  findFirst: async () => null,
});
const prisma = new Proxy({}, { get: (_t, name) => model(String(name)) });

let cookieJar: Record<string, string> = {};

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma }));
jest.mock("next/headers", () => ({
  cookies: () => ({ get: (name: string) => (cookieJar[name] ? { value: cookieJar[name] } : undefined) }),
}));
jest.mock("@/components/admin/AdminWrapper", () => ({ AdminWrapper: () => null }));
jest.mock("@/components/admin/AdminDenied", () => ({ AdminDenied: () => null }));
jest.mock("@/components/admin/admin-dashboard", () => ({ AdminDashboard: () => null }));
jest.mock("@/app/admin/projects/DeleteProjectButton", () => ({ DeleteProjectButton: () => null }));
jest.mock("@/components/world/primitives", () => ({ RetroBox: () => null }));

process.env.WORLD_ENCRYPTION_KEY = "test-key-for-admin-access-tests-only";
process.env.WORLD_ADMIN_ADDRESSES = ADMIN;

import { setSession } from "@/lib/world/session";
import { AdminDenied } from "@/components/admin/AdminDenied";
import AdminPage from "@/app/admin/page";
import AdminProjectsPage from "@/app/admin/projects/page";
import { GET as leaderboard } from "@/app/api/leaderboard/route";
import { GET as getUser } from "@/app/api/users/route";
import { GET as rewards } from "@/app/api/rewards/route";
import { GET as checkAdmin } from "@/app/api/auth/check-admin/route";

function sessionCookie(address: string) {
  const res = NextResponse.json({});
  setSession(res, address as `0x${string}`);
  return res.cookies.get("world_session")!.value;
}

function request(url: string, address?: string) {
  const headers: Record<string, string> = {};
  if (address) headers.cookie = `world_session=${sessionCookie(address)}`;
  return new NextRequest(`http://localhost${url}`, { headers });
}

function forgedAdminCookie() {
  const [, signature] = sessionCookie(MEMBER).split(".");
  const payload = Buffer.from(JSON.stringify({ address: ADMIN, iat: 0, exp: Date.now() + 1e9 })).toString("base64url");
  return `${payload}.${signature}`;
}

beforeEach(() => {
  calls.length = 0;
  cookieJar = {};
});

const outsiders: [string, () => Record<string, string>][] = [
  ["a signed-out visitor", () => ({})],
  ["a signed-in non-admin", () => ({ world_session: sessionCookie(MEMBER) })],
  ["a forged admin cookie", () => ({ world_session: forgedAdminCookie() })],
];

describe.each([
  ["/admin", AdminPage],
  ["/admin/projects", AdminProjectsPage],
] as [string, () => Promise<ReactElement>][])("%s", (_path, Page) => {
  it.each(outsiders)("loads and sends nothing to %s", async (_who, jar) => {
    cookieJar = jar();
    const element = await Page();
    expect(element.type).toBe(AdminDenied);
    expect(element.props).toEqual({});
    expect(calls).toEqual([]);
  });

  it("still loads for an admin", async () => {
    cookieJar = { world_session: sessionCookie(ADMIN) };
    const element = await Page();
    expect(element.type).not.toBe(AdminDenied);
    expect(calls.length).toBeGreaterThan(0);
  });
});

it("gives the admin dashboard its user rows", async () => {
  cookieJar = { world_session: sessionCookie(ADMIN) };
  const element = await AdminPage();
  expect(element.props.children.props.topUsers[0]).toMatchObject({ address: SECRET_WALLET, discordId: SECRET_DISCORD });
});

describe("GET /api/leaderboard", () => {
  it("refuses everyone but admins", async () => {
    expect((await leaderboard(request("/api/leaderboard"))).status).toBe(401);
    expect((await leaderboard(request("/api/leaderboard", MEMBER))).status).toBe(403);
    expect(calls).toEqual([]);
  });

  it("answers an admin", async () => {
    const res = await leaderboard(request("/api/leaderboard", ADMIN));
    expect(res.status).toBe(200);
    expect((await res.json())[0].address).toBe(SECRET_WALLET);
  });
});

describe("GET /api/users", () => {
  const url = `/api/users?walletAddress=${MEMBER}`;

  it("only returns the caller's own account", async () => {
    expect((await getUser(request(url))).status).toBe(401);
    expect((await getUser(request(url, ADMIN))).status).toBe(403);
    expect((await getUser(request(url, MEMBER))).status).toBe(200);
  });
});

it("GET /api/rewards counts claims without saying whose they are", async () => {
  const [reward] = await (await rewards(request("/api/rewards"))).json();
  expect(reward.claimCount).toBe(1);
  expect(reward).not.toHaveProperty("claims");
});

it("GET /api/auth/check-admin agrees with the pages", async () => {
  const ask = async (address?: string) => (await (await checkAdmin(request("/api/auth/check-admin", address))).json()).isAdmin;
  expect([await ask(), await ask(MEMBER), await ask(ADMIN)]).toEqual([false, false, true]);
});
