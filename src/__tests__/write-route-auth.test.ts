import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";

const OWNER = "0x00000000000000000000000000000000000000aa";
const OTHER = "0x00000000000000000000000000000000000000bb";
const ADMIN = "0x00000000000000000000000000000000000000cc";

const user = {
  findUnique: jest.fn<any>(async ({ where }: any) => ({ id: where.address, address: where.address })),
  update: jest.fn<any>(async ({ data }: any) => data),
};
const project = {
  findUnique: jest.fn<any>(async () => ({ id: "p1" })),
  findFirst: jest.fn<any>(async () => null),
  update: jest.fn<any>(async () => ({ id: "p1" })),
  create: jest.fn<any>(async () => ({ id: "p1" })),
};
const wallMessage = { create: jest.fn<any>(async ({ data }: any) => ({ id: "w1", ...data })) };
const board = { create: jest.fn<any>(async () => ({ id: "b1" })) };

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: { user: { ...user, findFirst: jest.fn<any>(async () => ({ handle: "ana" })) }, project, board, wallMessage } }));

process.env.WORLD_ENCRYPTION_KEY = "test-key-for-route-auth-tests-only";
process.env.WORLD_ADMIN_ADDRESSES = ADMIN;

import { setSession } from "@/lib/world/session";
import { POST as createProject } from "@/app/api/projects/route";
import { PUT as editProject, DELETE as deleteProject } from "@/app/api/projects/[projectId]/route";
import { POST as createBoard } from "@/app/api/forum/boards/route";
import { POST as leaveNote } from "@/app/api/users/[address]/wall/route";
import { POST as saveFavorites } from "@/app/api/users/[address]/favorites/route";

function request(address?: string) {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest("http://localhost/api", {
    method: "POST",
    headers,
    body: JSON.stringify({ name: "n", title: "t", description: "d", favoriteGames: ["chess"], content: "hello", authorName: "someone else", authorAddress: OTHER }),
  });
}

const projectParams = { params: { projectId: "p1" } };
const adminRoutes: [string, (req: NextRequest) => Promise<Response>][] = [
  ["create project", (req) => createProject(req)],
  ["edit project", (req) => editProject(req, projectParams)],
  ["delete project", (req) => deleteProject(req, projectParams)],
  ["create board", (req) => createBoard(req)],
];

beforeEach(() => {
  jest.clearAllMocks();
});

describe.each(adminRoutes)("%s", (_name, call) => {
  it("rejects signed-out and non-admin callers without writing", async () => {
    expect((await call(request())).status).toBe(401);
    expect((await call(request(OTHER))).status).toBe(403);
    expect(project.create).not.toHaveBeenCalled();
    expect(project.update).not.toHaveBeenCalled();
    expect(board.create).not.toHaveBeenCalled();
  });

  it("allows an admin", async () => {
    expect((await call(request(ADMIN))).status).toBe(200);
  });
});

describe("favorites", () => {
  const params = { params: { address: OWNER.toUpperCase().replace("0X", "0x") } };

  it("rejects signed-out callers and other wallets without writing", async () => {
    expect((await saveFavorites(request(), params)).status).toBe(401);
    expect((await saveFavorites(request(OTHER), params)).status).toBe(403);
    expect(user.update).not.toHaveBeenCalled();
  });

  it("allows the owner, whatever the address case", async () => {
    expect((await saveFavorites(request(OWNER), params)).status).toBe(200);
    expect(user.update).toHaveBeenCalledTimes(1);
  });
});

describe("a note on somebody's profile", () => {
  const params = { params: { address: OWNER } };

  it("needs a signed-in writer", async () => {
    expect((await leaveNote(request(), params)).status).toBe(401);
    expect(wallMessage.create).not.toHaveBeenCalled();
  });

  it("carries the writer's own name, whatever the request says", async () => {
    expect((await leaveNote(request(ADMIN), params)).status).toBe(201);
    expect((wallMessage.create.mock.calls[0] as any)[0].data).toMatchObject({ authorAddress: ADMIN, authorName: "@ana", profileAddress: OWNER });
  });
});
