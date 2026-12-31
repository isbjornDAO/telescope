import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";

const ME = "0x00000000000000000000000000000000000000aa";
const OTHER = "0x00000000000000000000000000000000000000bb";

type Row = { id: string; address: string; handle: string; discordId?: string; username?: string };
const rows: Row[] = [];
const signedInToDiscord: { as: { id: string; username: string } | null } = { as: null };

const user = {
  findUnique: jest.fn<any>(async ({ where }: any) => rows.find((r) => (where.address ? r.address === where.address : r.handle === where.handle)) ?? null),
  findFirst: jest.fn<any>(async ({ where }: any) => rows.find((r) => r.discordId === where.discordId && r.id !== where.NOT?.id) ?? null),
  update: jest.fn<any>(async ({ where, data }: any) => {
    const row = rows.find((r) => r.id === where.id)!;
    for (const [key, value] of Object.entries(data)) if (value !== undefined) (row as any)[key] = value;
    return row;
  }),
};

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: { user } }));
jest.mock("next-auth", () => ({ getServerSession: jest.fn(async () => (signedInToDiscord.as ? { discordUser: signedInToDiscord.as } : null)) }));

process.env.WORLD_ENCRYPTION_KEY = "test-key-for-route-auth-tests-only";

import { setSession } from "@/lib/world/session";
import { POST as connect } from "@/app/api/connect-discord/route";

/** A request from somebody signed in as `address`, or from nobody. The body is what the old page used to send. */
function request(address?: string, body: unknown = {}) {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest("http://localhost/api/connect-discord", { method: "POST", headers, body: JSON.stringify(body) });
}

beforeEach(() => {
  jest.clearAllMocks();
  rows.length = 0;
  rows.push({ id: "me", address: ME, handle: "member_aaaaaaa" }, { id: "other", address: OTHER, handle: "ana" });
  signedInToDiscord.as = { id: "111", username: "Frost Byte" };
});

describe("tying a Discord account to a wallet", () => {
  it("needs the wallet's own session", async () => {
    const res = await connect(request());
    expect(res.status).toBe(401);
    expect(user.update).not.toHaveBeenCalled();
  });

  it("needs a Discord session", async () => {
    signedInToDiscord.as = null;
    const res = await connect(request(ME));
    expect(res.status).toBe(400);
    expect(user.update).not.toHaveBeenCalled();
  });

  it("ties it to whoever is signed in, whatever the request says", async () => {
    const res = await connect(request(ME, { address: OTHER, message: "anything they once signed", signature: "0x00" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(rows.find((r) => r.id === "me")).toMatchObject({ discordId: "111", username: "Frost Byte", handle: "frost_byte" });
    expect(rows.find((r) => r.id === "other")).toEqual({ id: "other", address: OTHER, handle: "ana" });
  });

  it("keeps a name somebody already chose", async () => {
    await connect(request(OTHER));
    expect(rows.find((r) => r.id === "other")).toMatchObject({ discordId: "111", handle: "ana" });
  });

  it("will not tie one Discord account to two wallets, and does not say whose it is", async () => {
    rows[1].discordId = "111";
    const res = await connect(request(ME));
    expect(res.status).toBe(409);
    expect(JSON.stringify(await res.json())).not.toContain(OTHER);
    expect(user.update).not.toHaveBeenCalled();
  });

  it("can be asked twice", async () => {
    await connect(request(ME));
    const res = await connect(request(ME));
    expect(res.status).toBe(200);
  });
});
