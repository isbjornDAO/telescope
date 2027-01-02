import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { forumDb, newId } from "./fake-db";

const db = forumDb();
jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-project-vote-tests-only";

import { GET as read, POST as send } from "@/app/api/world/builder-projects/votes/route";
import { KNOWN_PROJECTS } from "@/components/projects/tile";
import { byBacking, dollars, isBacked, paidByProject, voteTarget } from "@/lib/project-votes";
import { OURS } from "@/lib/partners";
import { forgetVotes } from "@/lib/project-votes-db";
import { LEDGER } from "@/lib/treasury";
import { setSession } from "@/lib/world/session";

const ANA = "0x00000000000000000000000000000000000000aa";
const BEN = "0x00000000000000000000000000000000000000bb";
const [FIRST, SECOND] = KNOWN_PROJECTS.filter((p) => !p.href).map((p) => p.id);
/** An organisation's project, and the organisation it belongs to. */
const TEAMS = KNOWN_PROJECTS.find((p) => p.href && !OURS.includes(p.id.slice("team-".length)))!.id;
const TEAM = TEAMS.slice("team-".length);

function as(address: string | null, body?: object) {
  const headers: Record<string, string> = {};
  if (address) {
    const res = NextResponse.json({});
    setSession(res, address as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest("http://localhost/api/world/builder-projects/votes", body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
}
const vote = (who: string | null, id: string, on = true) => send(as(who, { id, on }));
const votes = async (who: string | null) => (await (await read(as(who))).json()).votes;

beforeEach(() => {
  process.env.DATABASE_URL = "mongodb://test";
  for (const t of ["reaction", "user", "builderProject", "partner"] as const) db[t].rows.length = 0;
  for (const address of [ANA, BEN]) db.user.rows.push({ id: address, address, handle: address.slice(-2), crewMemberships: [] });
});

describe("the order of projects", () => {
  const cards = ["a", "b", "c", "d"].map((id) => ({ id }));
  const ids = (list: { id: string }[]) => list.map((p) => p.id).join("");

  it("puts the most votes first and leaves the rest where they were", () => {
    expect(ids(byBacking(cards, {}, {}))).toBe("abcd");
    expect(ids(byBacking(cards, { c: { count: 2, mine: false }, d: { count: 5, mine: true } }, {}))).toBe("dcab");
  });

  it("lets money through Telescope decide between equal votes", () => {
    expect(ids(byBacking(cards, { a: { count: 1, mine: false }, c: { count: 1, mine: false } }, { c: 40, b: 900 }))).toBe("cabd");
    expect(isBacked("b", {}, { b: 900 })).toBe(true);
    expect(isBacked("d", { d: { count: 0, mine: false } }, {})).toBe(false);
  });

  it("adds up what the books paid each project, and nothing else", () => {
    const lines = [
      { date: "2027-01-01", what: "Sale", usd: 500, receipt: "https://example.org/1" },
      { date: "2027-01-02", what: "Grant", usd: -120, receipt: "https://example.org/2", project: "a" },
      { date: "2027-01-03", what: "Grant", usd: -30.5, receipt: "https://example.org/3", project: "a" },
      { date: "2027-01-04", what: "Hosting", usd: -20, receipt: "https://example.org/4" },
      { date: "2027-01-05", what: "Paid back", usd: 10, receipt: "https://example.org/5", project: "b" },
    ];
    expect(paidByProject(lines)).toEqual({ a: 150.5 });
    expect([dollars(1200), dollars(150.5)]).toEqual(["$1,200", "$150.50"]);
  });

  it("only lets the real books pay a project that is on the page", () => {
    // People's own projects have an id from the database, 24 letters and digits long.
    const known = KNOWN_PROJECTS.map((p) => p.id);
    for (const { project } of LEDGER) if (project) expect(known.includes(project) || /^[0-9a-f]{24}$/.test(project)).toBe(true);
  });
});

describe("voting for a project", () => {
  afterEach(() => void delete process.env.VERCEL_ENV);

  it("counts one vote for each account and never keeps who", async () => {
    expect(await votes(null)).toEqual({});
    expect(await (await vote(ANA, FIRST)).json()).toEqual({ count: 1, mine: true });
    await vote(ANA, FIRST);
    await vote(BEN, FIRST);
    await vote(BEN, SECOND);
    expect(await votes(ANA)).toEqual({ [FIRST]: { count: 2, mine: true }, [SECOND]: { count: 1, mine: false } });
    expect(await votes(null)).toEqual({ [FIRST]: { count: 2, mine: false }, [SECOND]: { count: 1, mine: false } });
    for (const address of [ANA, BEN]) expect(JSON.stringify(db.reaction.rows)).not.toContain(address.slice(2));
  });

  it("takes a vote back", async () => {
    await vote(ANA, FIRST);
    await vote(BEN, FIRST);
    expect(await (await vote(ANA, FIRST, false)).json()).toEqual({ count: 1, mine: false });
    expect(await votes(BEN)).toEqual({ [FIRST]: { count: 1, mine: true } });
  });

  it("needs somebody signed in, and a project that is here", async () => {
    expect((await vote(null, FIRST)).status).toBe(401);
    expect((await vote(ANA, "no-such-project")).status).toBe(404);
    expect((await vote(ANA, newId())).status).toBe(404);
    expect(db.reaction.rows).toEqual([]);
  });

  it("takes a vote for somebody's own project from anyone but them", async () => {
    const id = newId();
    db.builderProject.rows.push({ id, ownerId: ANA });
    expect((await vote(ANA, id)).status).toBe(403);
    expect(await (await vote(BEN, id)).json()).toEqual({ count: 1, mine: true });
  });

  it("keeps an organisation that has not agreed out of it on the live site", async () => {
    expect(await (await vote(ANA, TEAMS)).json()).toEqual({ count: 1, mine: true });
    process.env.VERCEL_ENV = "production";
    expect(await votes(ANA)).toEqual({});
    expect((await vote(BEN, TEAMS)).status).toBe(404);
    db.partner.rows.push({ team: TEAM, public: true, status: "yes" });
    expect(await votes(ANA)).toEqual({ [TEAMS]: { count: 1, mine: true } });
    expect(await (await vote(BEN, TEAMS)).json()).toEqual({ count: 2, mine: true });
  });

  it("forgets the votes of a project that goes, and leaves the others", async () => {
    await vote(ANA, FIRST);
    await vote(ANA, SECOND);
    db.reaction.rows.push({ target: "post-1", emoji: "👍", who: "somebody" });
    await forgetVotes(FIRST);
    expect(db.reaction.rows.map((r) => r.target).sort()).toEqual(["post-1", voteTarget(SECOND)]);
  });
});
