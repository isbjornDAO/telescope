import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { table } from "./fake-db";

const MAKER = "0x00000000000000000000000000000000000000aa";
const OTHER = "0x00000000000000000000000000000000000000bb";
const ADMIN = "0x00000000000000000000000000000000000000cc";
const PROJECT = "a".repeat(24);

const db = {
  user: table([MAKER, OTHER, ADMIN].map((address) => ({ id: address.slice(-2), address }))),
  builderProject: table([{ id: PROJECT, ownerId: "aa", title: "Reef Watch", topic: "oceans", category: "OTHER", emoji: "🪸" }]),
  shopCollection: table([], undefined, { status: "waiting", contract: null, checkedAt: null }),
};
const { create: save, deleteMany: drop } = db.shopCollection;
// The real table says how many rows went, and keeps every address once.
db.shopCollection.deleteMany = (async (q: Parameters<typeof drop>[0]) => {
  const had = db.shopCollection.rows.length;
  await drop(q);
  return { count: had - db.shopCollection.rows.length };
}) as unknown as typeof drop;
db.shopCollection.create = async (q) => {
  if (db.shopCollection.rows.some((r) => r.slug === q.data.slug)) throw new Prisma.PrismaClientKnownRequestError("taken", { code: "P2002", clientVersion: "5" });
  return save(q);
};
jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({}) }));
jest.mock("@/lib/prisma", () => ({ prisma: new Proxy({}, { get: (_, name: keyof typeof db) => db[name] }) }));

process.env.WORLD_ENCRYPTION_KEY = "test-key-for-collections-only";
process.env.WORLD_ADMIN_ADDRESSES = ADMIN;
process.env.R2_PUBLIC_URL = "https://media.example.org";
process.env.DATABASE_URL = "mongodb://nowhere";

import { GET, POST } from "@/app/api/shop/collections/route";
import { DELETE, PATCH } from "@/app/api/shop/collections/[slug]/route";
import { slugsFor, type CollectionCard } from "@/lib/collections";
import { EXAMPLES } from "@/lib/collections/examples";
import { collectionAt } from "@/lib/collections/store";
import { setSession } from "@/lib/world/session";

function as(who: string | null, body?: unknown) {
  const headers: Record<string, string> = {};
  if (who) {
    const res = NextResponse.json({});
    setSession(res, who as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest("http://localhost/api", { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
}
const kept = (n: number | string) => `https://media.example.org/media/2026/12/${n}.webp`;
const good = { projectId: PROJECT, name: "Reef photos", line: "What we saw this winter.", cover: kept(1), pieces: [1, 2, 3].map((n) => ({ name: `#${n}`, picture: kept(n) })) };
const send = (who: string | null, changes = {}) => POST(as(who, { ...good, ...changes }));
const cards = async (who: string | null): Promise<CollectionCard[]> => (await (await GET(as(who))).json()).collections;
const seenBy = async (who: string | null) => (await cards(who)).filter((c) => !c.example).map((c) => c.slug);
/** What an admin has in front of them when they decide. */
const seenAt = async (slug: string) => (await collectionAt(slug, as(ADMIN)))?.seen;
const check = async (who: string | null, slug: string, status: string, seen?: string) => PATCH(as(who, { status, seen: seen ?? (await seenAt(slug)) }), { params: { slug } });

const live = process.env.VERCEL_ENV;
beforeEach(() => void db.shopCollection.rows.splice(0));
afterEach(() => { if (live === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = live; });

describe("a project's collection", () => {
  it("waits out of sight until an admin has said yes", async () => {
    expect(await (await send(MAKER)).json()).toEqual({ slug: "reef-photos" });
    expect(await seenBy(null)).toEqual([]);
    expect(await seenBy(OTHER)).toEqual([]);
    expect(await collectionAt("reef-photos", as(OTHER))).toBeNull();
    expect(await seenBy(MAKER)).toEqual(["reef-photos"]);
    expect(await collectionAt("reef-photos", as(MAKER))).toMatchObject({ status: "waiting", yours: true, checks: false, by: { name: "Reef Watch" } });
    expect(await collectionAt("reef-photos", as(ADMIN))).toMatchObject({ yours: false, checks: true });

    expect((await check(null, "reef-photos", "shown")).status).toBe(401);
    expect((await check(MAKER, "reef-photos", "shown")).status).toBe(403);
    expect(await seenBy(null)).toEqual([]);
    expect((await check(ADMIN, "reef-photos", "shown")).status).toBe(200);
    expect(await seenBy(null)).toEqual(["reef-photos"]);
    await check(ADMIN, "reef-photos", "refused");
    expect(await seenBy(null)).toEqual([]);
    expect(await collectionAt("reef-photos", as(null))).toBeNull();
  });

  it("stays where its maker finds it after a no, and nobody else does", async () => {
    await send(MAKER);
    await check(ADMIN, "reef-photos", "refused");
    expect(await cards(MAKER)).toMatchObject([{ slug: "reef-photos", status: "refused" }]);
    for (const who of [null, OTHER, ADMIN]) expect(await seenBy(who)).toEqual([]);
    // What still waits comes first, and a preview puts no example beside their own.
    await send(MAKER, { name: "Second try" });
    process.env.VERCEL_ENV = "preview";
    expect((await cards(MAKER)).map((c) => [c.slug, c.status])).toEqual([["second-try", "waiting"], ["reef-photos", "refused"]]);
  });

  it("gets its yes only as the admin saw it, never something else at the same address", async () => {
    await send(MAKER);
    const seen = await seenAt("reef-photos");
    expect(seen).toMatch(/^[0-9a-f]{24}$/);
    // Only whoever checks is told which one it is, and never on a card.
    expect(await collectionAt("reef-photos", as(MAKER))).not.toHaveProperty("seen");
    expect(JSON.stringify(await cards(ADMIN))).not.toContain(seen);
    // Its maker swaps it for another one under the same address before the admin presses yes.
    await DELETE(as(MAKER), { params: { slug: "reef-photos" } });
    await send(MAKER, { line: "Something else entirely." });
    const late = await check(ADMIN, "reef-photos", "shown", seen);
    expect([late.status, await late.json()]).toEqual([409, { error: "That collection has changed." }]);
    expect(await seenBy(null)).toEqual([]);
    for (const junk of [undefined, "", "reef-photos", { $ne: null }]) expect((await PATCH(as(ADMIN, { status: "shown", seen: junk }), { params: { slug: "reef-photos" } })).status).toBe(422);
    expect((await check(ADMIN, "reef-photos", "shown")).status).toBe(200);
    expect(await seenBy(null)).toEqual(["reef-photos"]);
  });

  it("belongs to somebody's own project, with pictures from our own storage", async () => {
    expect((await send(null)).status).toBe(401);
    expect((await send(OTHER)).status).toBe(403);
    for (const bad of [
      { cover: "https://elsewhere.example/x.webp" },
      { cover: "https://media.example.org/media/2026/12/film.mp4" },
      { pieces: good.pieces.slice(1) },
      { pieces: [...good.pieces, { name: "#4", picture: "javascript:alert(1)" }] },
      { pieces: Array.from({ length: 61 }, (_, n) => ({ name: "x", picture: kept(n) })) },
      { name: "" },
      { line: "x".repeat(141) },
      { projectId: "not an id" },
    ])
      expect((await send(MAKER, bad)).status).toBe(422);
    expect(db.shopCollection.rows).toHaveLength(0);
  });

  it("gets an address of its own", async () => {
    expect(await (await send(MAKER, { name: "New" })).json()).toEqual({ slug: "new-2" });
    expect(await (await send(MAKER, { name: "Puppets!" })).json()).toEqual({ slug: "puppets-2" });
    expect(await (await send(MAKER, { name: "puppets" })).json()).toEqual({ slug: "puppets-3" });
    // Three wait already.
    expect((await send(MAKER)).status).toBe(429);
    expect(slugsFor("")[0]).toBe("collection-2");
  });

  it("is deleted by its maker or an admin, and nobody else", async () => {
    await send(MAKER);
    const gone = async (who: string | null) => (await DELETE(as(who), { params: { slug: "reef-photos" } })).status;
    expect(await gone(null)).toBe(401);
    expect(await gone(OTHER)).toBe(404);
    expect(db.shopCollection.rows).toHaveLength(1);
    expect(await gone(MAKER)).toBe(200);
    expect(db.shopCollection.rows).toHaveLength(0);
  });
});

describe("examples", () => {
  const examples = async () => (await cards(null)).filter((c) => c.example);

  it("fill a preview until the first real one, and never the live site", async () => {
    expect(await examples()).toHaveLength(EXAMPLES.length);
    await send(MAKER);
    expect(await examples()).toHaveLength(EXAMPLES.length);
    // Never beside a real one: whoever sees the one that waits sees no example next to it.
    expect((await cards(MAKER)).map((c) => c.slug)).toEqual(["reef-photos"]);
    expect((await cards(ADMIN)).map((c) => c.slug)).toEqual(["reef-photos"]);
    await check(ADMIN, "reef-photos", "shown");
    expect(await examples()).toEqual([]);

    db.shopCollection.rows.splice(0);
    process.env.VERCEL_ENV = "production";
    expect(await examples()).toEqual([]);
    expect(await collectionAt("reef-garden", as(null))).toBeNull();
  });

  it("never hide a real collection that has the same address", async () => {
    const { slug } = EXAMPLES[0];
    expect(await (await send(MAKER, { name: EXAMPLES[0].name })).json()).toEqual({ slug });
    expect(await collectionAt(slug, as(MAKER))).toMatchObject({ yours: true, status: "waiting", by: { name: "Reef Watch" } });
    expect((await collectionAt(slug, as(MAKER)))!.example).toBeUndefined();
    // Whoever may not see the real one yet still gets the example on a preview.
    expect(await collectionAt(slug, as(null))).toMatchObject({ example: true });
    await check(ADMIN, slug, "shown");
    expect((await collectionAt(slug, as(null)))!.example).toBeUndefined();
  });

  it("have enough pictures, no price, and no real project behind them", () => {
    for (const c of EXAMPLES) {
      expect(c.pieces.length % 6).toBe(0);
      expect(c.by.href).toBeUndefined();
      expect(JSON.stringify(c)).not.toMatch(/AVAX|\$|price/i);
    }
  });
});
