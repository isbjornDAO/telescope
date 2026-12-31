/** @jest-environment node */
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { Prisma } from "@prisma/client";

type Row = { address: string; handle?: string | null };
const rows: Row[] = [];
const clash = () => new Prisma.PrismaClientKnownRequestError("taken", { code: "P2002", clientVersion: "test" });

/** Like the real database: names are unique, and having no name counts as a name. */
const user = {
  findUnique: jest.fn(async ({ where }: { where: Partial<Row> }) => rows.find((r) => (where.address ? r.address === where.address : r.handle === where.handle)) ?? null),
  create: jest.fn(async ({ data }: { data: Row }) => {
    if (rows.some((r) => r.address === data.address || (r.handle ?? null) === (data.handle ?? null))) throw clash();
    rows.push(data);
    return data;
  }),
};
jest.mock("@/lib/prisma", () => ({ prisma: { user } }));

import { boardTitle, presentBoards } from "@/lib/forum-boards";
import { createUser, isStartingName, nameFrom, startingName } from "@/lib/world/new-user";

afterEach(() => void rows.splice(0));

describe("new accounts", () => {
  test("a nameless account from before does not lock out everyone after it", async () => {
    rows.push({ address: "0xold" });
    await createUser({ address: "0xa" });
    await createUser({ address: "0xb" });
    expect(rows).toHaveLength(3);
    expect(rows.slice(1).every((r) => isStartingName(r.handle) && /^[a-z0-9_]{3,24}$/.test(r.handle!))).toBe(true);
  });

  test("two tabs signing in at once get the same account", async () => {
    const [a, b] = await Promise.all([createUser({ address: "0xa" }), createUser({ address: "0xa" })]);
    expect(a).toBe(b);
    expect(rows).toHaveLength(1);
  });

  test("a chosen name is not a starting one", () => {
    expect(isStartingName(startingName())).toBe(true);
    expect(isStartingName(null)).toBe(true);
    expect(isStartingName("member_of_the_year")).toBe(false);
    expect(isStartingName("ana")).toBe(false);
  });

  test("a Discord name is used only when it fits and is free", async () => {
    rows.push({ address: "0xa", handle: "ana" });
    expect(await nameFrom("Ana")).toBeUndefined();
    expect(await nameFrom("bear.avax")).toBe("bear_avax");
    expect(await nameFrom("a")).toBeUndefined();
    expect(await nameFrom(null)).toBeUndefined();
  });
});

test("a board saved without a title still has a name", () => {
  expect(boardTitle({ name: "gen", title: null })).toBe("General");
  expect(boardTitle({ name: "mine", title: null })).toBe("mine");
  expect(presentBoards([{ name: "gen", title: null, description: null }])[0]).toMatchObject({ title: "General", description: expect.stringMatching(/climate/) });
});
