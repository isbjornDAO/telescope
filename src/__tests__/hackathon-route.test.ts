/** @jest-environment node */
const create = jest.fn();
const count = jest.fn();
const findMany = jest.fn();
jest.mock("@/lib/prisma", () => ({ prisma: { hackathonSignup: { create, count, findMany } } }));
jest.mock("@/lib/world/session", () => {
  const { WorldError } = jest.requireActual("@/lib/world/errors");
  return {
    requirePlatformAdmin: jest.fn(async () => {
      throw new WorldError("Admin only.", 403);
    }),
  };
});

import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/hackathon/route";

const post = (body: unknown) =>
  POST(new NextRequest("http://localhost/api/hackathon", { method: "POST", body: JSON.stringify(body) }));
const person = { kind: "BUILDER", name: "Ada", email: "ada@example.com" };

beforeEach(() => {
  jest.clearAllMocks();
  count.mockResolvedValue(0);
});

describe("/api/hackathon", () => {
  it("saves a sign-up without an account and does not echo it back", async () => {
    const res = await post(person);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    expect(create).toHaveBeenCalledWith({ data: { ...person, shareWithSponsors: false } });
  });

  it("drops bot submissions", async () => {
    await post({ ...person, website: "spam" });
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses bad input, projects outside the build weeks, and floods", async () => {
    expect((await post({ ...person, email: "nope" })).status).toBe(422);
    expect((await post({ ...person, kind: "PROJECT", link: "https://example.com" })).status).toBe(409);
    count.mockResolvedValue(200);
    expect((await post(person)).status).toBe(429);
    expect(create).not.toHaveBeenCalled();
  });

  it("never lists sign-ups to a non-admin", async () => {
    const res = await GET(new NextRequest("http://localhost/api/hackathon"));
    expect(res.status).toBe(403);
    expect(findMany).not.toHaveBeenCalled();
  });
});
