import { GET } from "@/app/api/users/[address]/forum-posts/route";
import { prisma } from "@/lib/prisma";
import { isRestricted, parseAudience, serializeAudience } from "@/lib/world/audience";
import type { NextRequest } from "next/server";

jest.mock("@/lib/prisma", () => ({ prisma: { post: { findMany: jest.fn() } } }));

const narrow = serializeAudience({ kind: "attributes", require: [{ attr: "nodeType", atLeast: "ANCHOR" }] });
const post = (id: string, over = {}) => ({ id, comment: id, audience: null, createdAt: new Date(), thread: { audience: null, board: { name: "gen", title: "General", audience: null } }, ...over });

it("lists only open posts made under the person's name", async () => {
  const find = prisma.post.findMany as jest.Mock;
  find.mockResolvedValue([post("open"), post("narrow", { audience: narrow })]);
  const res = await GET({} as NextRequest, { params: { address: "0x1" } });
  expect(find.mock.calls[0][0].where).toMatchObject({ walletAddress: "0x1", anonymous: false });
  const ids = ((await res.json()) as { id: string }[]).map((p) => p.id);
  expect(isRestricted(parseAudience(narrow))).toBe(true);
  expect(ids).toEqual(["open"]);
});
