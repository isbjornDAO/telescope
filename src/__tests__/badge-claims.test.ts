import { beforeEach, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { table } from "./fake-db";

const db: any = { user: table([]), badge: table([]) };
db.userBadge = table([], (r) => ({ ...r, badge: db.badge.rows.find((b: any) => b.id === r.badgeId) }));
jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-badge-tests-only";

import { avalancheYear, hereBadge } from "@/lib/badge-claims";
import { setSession } from "@/lib/world/session";
import { POST } from "@/app/api/world/me/badges/route";

const ANA = `0x${"aa".padStart(40, "0")}` as `0x${string}`;
const claim = (body: object, signedIn = true) => {
  const res = NextResponse.json({});
  if (signedIn) setSession(res, ANA);
  const cookie = signedIn ? `world_session=${res.cookies.get("world_session")!.value}` : "";
  return POST(new NextRequest("http://localhost/api", { method: "POST", headers: { cookie }, body: JSON.stringify(body) }));
};
const chain = (answer: object, ok = true) => (global.fetch = jest.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => answer })) as never);
const names = () => db.badge.rows.map((b: any) => b.name);

beforeEach(() => {
  for (const t of [db.user, db.badge, db.userBadge]) t.rows.length = 0;
  db.user.rows.push({ id: "u1", address: ANA });
  jest.spyOn(console, "error").mockImplementation(() => {});
});

it("gives this month's badge once, and only to somebody signed in", async () => {
  expect((await claim({ claim: "here" }, false)).status).toBe(401);
  await claim({ claim: "here" });
  await claim({ claim: "here" });
  expect(names()).toEqual([hereBadge().name]);
  expect(db.userBadge.rows).toHaveLength(1);
  expect(hereBadge(new Date("2026-12-31T23:59:59Z")).name).toBe("Here in December 2026");
});

it("takes the wallet's year from the chain, not from the person", async () => {
  chain({ status: "1", message: "OK", result: [{ timeStamp: "1632000000" }] });
  expect((await claim({ claim: "avalanche", year: 2020 })).status).toBe(200);
  expect(names()).toEqual(["Avalanche since 2021"]);
  // A profile reads the year out of it for "Here since".
  expect(avalancheYear(names())).toBe("2021");
  expect(avalancheYear([hereBadge().name])).toBeUndefined();
  expect(db.userBadge.rows[0].reason).toBe("First transaction 18 September 2021");
  await claim({ claim: "avalanche" });
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

it("gives nothing to an unused wallet, or when the chain cannot be read", async () => {
  chain({ status: "0", message: "No transactions found", result: [] });
  expect((await claim({ claim: "avalanche" })).status).toBe(404);
  chain({ status: "0", message: "NOTOK", result: "Max rate limit reached" });
  expect((await claim({ claim: "avalanche" })).status).toBe(503);
  chain({}, false);
  expect((await claim({ claim: "avalanche" })).status).toBe(503);
  expect(db.userBadge.rows).toHaveLength(0);
});
