import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NextRequest, NextResponse } from "next/server";
import { table } from "./fake-db";

const db: any = {
  user: table([]), reward: table([], (r, inc) => (inc.claims ? { ...r, claims: db.claim.rows.filter((c: { rewardId: string }) => c.rewardId === r.id) } : r), { active: true, claimed: 0 }), claim: table([]),
  builderProject: table([], (p) => ({ ...p, owner: db.user.rows.find((u: any) => u.id === p.ownerId) })),
  impactEntry: table([], undefined, { checkNote: null }), rankedBallot: table([]), badge: table([]), userBadge: table([]),
};
db.$transaction = async (work: any) => {
  const before = JSON.stringify([db.reward.rows, db.user.rows]);
  try {
    return await work(db);
  } catch (error) {
    const [rewards, users] = JSON.parse(before);
    db.reward.rows.splice(0, 99, ...rewards);
    db.user.rows.splice(0, 99, ...users);
    throw error;
  }
};

jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-tournament-tests-only";
process.env.WORLD_ADMIN_ADDRESSES = "0x00000000000000000000000000000000000000cc";

import { worldDays } from "@/lib/happenings";
import { streamFrom } from "@/lib/live";
import { opensIn, stageOf, TOURNAMENT } from "@/lib/impact";
import { mediaFrom, mediaIn } from "@/lib/post-media";
import { buyState, GOODS } from "@/lib/shop";
import { socialLink } from "@/lib/socials";
import { setSession } from "@/lib/world/session";
import { GET as list, POST as enter } from "@/app/api/impact/route";
import { PATCH as change } from "@/app/api/impact/[id]/route";
import { POST as vote } from "@/app/api/impact/vote/route";
import { GET as goods } from "@/app/api/rewards/route";
import { POST as claim } from "@/app/api/rewards/claim/route";

const [ANA, BEN, ADMIN] = ["aa", "bb", "cc"].map((x) => `0x${x.padStart(40, "0")}`);
/** Long enough that it cannot turn up in a ballot by chance. */
const BEN_ID = "the-account-of-ben";
const PROJECT = "a".repeat(24);

function as(who: string | null, body?: object, method = "POST") {
  const headers: Record<string, string> = {};
  if (who) {
    const res = NextResponse.json({});
    setSession(res, who as `0x${string}`);
    headers.cookie = `world_session=${res.cookies.get("world_session")!.value}`;
  }
  return new NextRequest("http://localhost/api", body ? { method, headers, body: JSON.stringify(body) } : { headers });
}
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
const proven = (more: object = {}) => ({ projectId: PROJECT, impact: "energy", goal: "Twenty homes use less power.", start: 340, proof: "https://example.org/meters", provenAt: day(10), ...more });

beforeEach(() => {
  for (const t of Object.values(db) as any[]) if (t.rows) t.rows.length = 0;
  const person = { username: null, discordId: null, level: 1, xp: 0, coins: 10, crewMemberships: [] };
  db.user.rows.push({ ...person, id: "u1", address: ANA, handle: "ana" }, { ...person, id: BEN_ID, address: BEN, handle: "ben" }, { ...person, id: "u3", address: ADMIN, handle: "admin", coins: 0 });
  db.builderProject.rows.push({ id: PROJECT, ownerId: "u1", title: "Warm homes", summary: "", emoji: null, topic: null, kind: null, tags: [] });
});

describe("the impact tournament", () => {
  // It is closed until its day is settled, so the tests about entering open it first.
  beforeEach(() => { TOURNAMENT.opens = day(1); });
  afterEach(() => { TOURNAMENT.opens = null; });

  it("takes no entries and no votes until it opens, and says when that is", async () => {
    TOURNAMENT.opens = null;
    expect((await enter(as(ANA, proven()))).status).toBe(409);
    expect((await vote(as(BEN, { entryId: "b".repeat(24) }))).status).toBe(409);
    expect(db.impactEntry.rows).toHaveLength(0);
    const at = Date.parse("2027-02-01T12:00:00Z");
    for (const [opens, stage] of [[null, "soon"], ["soon", "soon"], ["2027-02-10", "soon"], ["2027-01-31", "open"]] as const) expect(stageOf({ opens, starts: null, ends: null }, at)).toBe(stage);
    expect([opensIn(null, at), opensIn("2027-02-10T12:00:00Z", at), opensIn("2027-02-02T12:00:00Z", at)]).toEqual(["Opens 2027", "Opens in 9 days", "Opens tomorrow"]);
  });

  it("lets in only a project of your own that has a recent result with a link", async () => {
    expect((await enter(as(null, proven()))).status).toBe(401);
    expect((await enter(as(BEN, proven()))).status).toBe(403);
    for (const wrong of [{ start: 0 }, { proof: "" }, { proof: "javascript:alert(1)" }, { provenAt: day(200) }, { provenAt: day(-5) }, { impact: "vibes" }])
      expect((await enter(as(ANA, proven(wrong)))).status).toBeGreaterThanOrEqual(400);
    expect(db.impactEntry.rows).toHaveLength(0);
    expect((await enter(as(ANA, proven()))).status).toBeLessThan(300);
  });

  it("shows an entry to everyone only once an admin has checked its proof, and only an admin can", async () => {
    await enter(as(ANA, proven()));
    const { id } = db.impactEntry.rows[0];
    const seen = async (who: string | null) => (await (await list(as(who))).text()).includes("Warm homes");
    expect([await seen(null), await seen(BEN), await seen(ANA), await seen(ADMIN)]).toEqual([false, false, true, true]);
    const check = (who: string) => change(as(who, { check: "in" }, "PATCH"), { params: { id } });
    expect((await check(ANA)).status).toBeGreaterThanOrEqual(400);
    expect(await seen(null)).toBe(false);
    expect((await check(ADMIN)).status).toBe(200);
    expect(await seen(null)).toBe(true);
    expect(db.userBadge.rows).toHaveLength(1);
  });

  it("counts one vote each, none for your own, and says no totals before the end", async () => {
    await enter(as(ANA, proven()));
    const entryId = (db.impactEntry.rows[0].id = "b".repeat(24));
    expect((await vote(as(BEN, { entryId }))).status).toBe(404);
    db.impactEntry.rows[0].check = "in";
    expect((await vote(as(null, { entryId }))).status).toBe(401);
    expect((await vote(as(ANA, { entryId }))).status).toBe(403);
    // The database holds one row per person, by this key.
    db.rankedBallot.upsert = async ({ create }: any) => {
      const had = db.rankedBallot.rows.find((r: any) => r.voterKey === create.voterKey);
      return had ? Object.assign(had, create) : db.rankedBallot.rows.push(create);
    };
    await vote(as(BEN, { entryId }));
    const after = await (await vote(as(BEN, { entryId }))).json();
    expect(JSON.stringify(after)).toContain('"votes":1');
    expect(JSON.stringify(after)).toContain('"result":null');
    expect(JSON.stringify(db.rankedBallot.rows)).not.toMatch(new RegExp(`${BEN}|${BEN_ID}|${entryId}`));
  });
});

describe("the shop", () => {
  const [puppet, key] = GOODS;
  const buy = (who: string | null, rewardId: string) => claim(as(who, { rewardId }));

  it("sells the old goods for the coins they cost, once each", async () => {
    expect((await buy(null, puppet.id)).status).toBe(401);
    expect(await (await buy(ANA, puppet.id)).json()).toMatchObject({ success: true, newCoins: 0 });
    expect(db.reward.rows[0]).toMatchObject({ name: "Puppet", claimed: 1 });
    expect((await buy(ANA, puppet.id)).status).toBe(400);
    expect(db.claim.rows).toHaveLength(1);
  });

  it("takes nothing when you have too few coins, and never sells more than there are", async () => {
    expect((await buy(ANA, key.id)).status).toBe(400);
    expect(db.reward.rows[0].claimed).toBe(0);
    expect(db.user.rows[0].coins).toBe(10);
    db.user.rows[0].coins = db.user.rows[1].coins = 100;
    expect((await buy(ANA, key.id)).status).toBe(200);
    expect((await buy(BEN, key.id)).status).toBe(400);
    expect(db.user.rows[1].coins).toBe(100);
    expect((await buy(BEN, "f".repeat(24))).status).toBe(404);
  });
});

describe("what the shop says is yours", () => {
  const [puppet] = GOODS;
  const seenBy = async (address?: string) => {
    const list: { name: string; hasClaimed: boolean; available: number }[] = await (await goods(new NextRequest(`http://localhost/api/rewards${address ? `?address=${address}` : ""}`))).json();
    return Object.fromEntries(list.map((g) => [g.name, [g.hasClaimed, g.available]]));
  };

  it("is yours however the wallet spells its address, and nobody else's", async () => {
    await claim(as(ANA, { rewardId: puppet.id }));
    expect(await seenBy(ANA.replace("aa", "AA"))).toEqual({ Puppet: [true, 49], "Mysterious Key": [false, 1] });
    expect(await seenBy(ANA)).toEqual(await seenBy(ANA.replace("aa", "AA")));
    expect(await seenBy(BEN)).toEqual({ Puppet: [false, 49], "Mysterious Key": [false, 1] });
    expect(await seenBy("not-an-address")).toEqual(await seenBy());
  });
});

describe("the buy button", () => {
  const good = { xpRequired: 10, available: 1, hasClaimed: false };
  it("says what stands between you and the thing", () => {
    expect(buyState(good, false, null)).toEqual({ label: "Connect to buy", can: true });
    expect(buyState(good, true, null).can).toBe(false);
    expect(buyState(good, true, 4)).toEqual({ label: "6 more to go", can: false });
    expect(buyState(good, true, 10)).toEqual({ label: "Buy", can: true });
    expect(buyState({ ...good, available: 0 }, true, 10).label).toBe("Sold out");
    expect(buyState({ ...good, available: 0, hasClaimed: true }, true, 0).label).toBe("Yours");
  });
});

describe("links people paste", () => {
  it("keeps a social link only when it goes to that place", () => {
    expect(socialLink("x", "@iggy")).toBe("https://x.com/iggy");
    expect(socialLink("instagram", "https://instagram.com/iggy/")).toBe("https://instagram.com/iggy");
    for (const bad of ["https://evil.example/x.com", "https://notx.com/iggy", "https://x.com@evil.example/", "javascript:alert(1)"]) expect(socialLink("x", bad)).toBeNull();
  });

  it("frames only video sites it knows", () => {
    expect(streamFrom("https://www.youtube.com/live/abc123")?.embed).toBe("https://www.youtube-nocookie.com/embed/abc123");
    for (const bad of ["https://evil.example/watch?v=abc", "http://youtube.com/watch?v=abc", "https://youtube.com.evil.example/watch?v=abc", "javascript:alert(1)", null]) expect(streamFrom(bad)?.embed ?? null).toBeNull();
    expect(mediaIn("My build: https://youtu.be/abc123 what do you think?").media?.url).toBe("https://youtu.be/abc123");
    expect(mediaIn("See https://example.org/page").media).toBeNull();
  });

  it("makes a card for a post on X or LinkedIn, and drops the link when it ends the words", () => {
    expect(mediaIn("Look at this. https://x.com/ember_energy/status/123")).toEqual({ media: { url: "https://x.com/ember_energy/status/123", site: "x", who: "@ember_energy", what: "Post on X", opens: true }, text: "Look at this." });
    expect(mediaFrom("https://www.linkedin.com/company/watttime")).toMatchObject({ site: "linkedin", who: "watttime" });
    for (const bad of ["https://notx.com/a", "https://linkedin.com.evil.example/in/a", "https://notlinkedin.com/in/a", "http://x.com/a", "nothing"]) expect(mediaFrom(bad)).toBeNull();
  });

  it("opens a post from X or LinkedIn in that site's own frame, and nothing else from there", () => {
    expect(streamFrom("https://x.com/ember_energy/status/123")).toEqual({ site: "X", url: "https://x.com/ember_energy/status/123", embed: "https://platform.twitter.com/embed/Tweet.html?id=123&dnt=true", post: true });
    // LinkedIn: either address a post goes by, on any of its country sites, whatever was added to the link when it was shared.
    const frame = (kind = "activity") => `https://www.linkedin.com/embed/feed/update/urn:li:${kind}:7158813794578624512`;
    const owid = "https://www.linkedin.com/posts/ourworldindata_what-is-the-largest-source-of-electricity-activity-7468994078702202880-xcmT";
    expect(streamFrom(owid)).toEqual({ site: "LinkedIn", url: owid, embed: "https://www.linkedin.com/embed/feed/update/urn:li:activity:7468994078702202880", post: true });
    for (const [link, kind] of [
      ["https://www.linkedin.com/posts/watttime_watttime-api-v3-use-examples-activity-7158813794578624512-z--D/?utm_source=share&utm_medium=member_desktop", "activity"],
      ["https://uk.linkedin.com/posts/somebody_activity-7158813794578624512-abCD", "activity"],
      ["https://www.linkedin.com/posts/activity-7158813794578624512-abCD", "activity"],
      ["https://www.linkedin.com/posts/somebody_a-title-ugcPost-7158813794578624512-abCD", "ugcPost"],
      ["https://www.linkedin.com/posts/somebody_a-title-share-7158813794578624512-abCD", "share"],
      ["https://www.linkedin.com/feed/update/urn:li:activity:7158813794578624512/", "activity"],
      ["https://www.linkedin.com/feed/update/urn%3Ali%3Ashare%3A7158813794578624512", "share"],
      ["https://www.linkedin.com/embed/feed/update/urn:li:ugcPost:7158813794578624512", "ugcPost"],
    ]) expect([link, streamFrom(link)?.embed]).toEqual([link, frame(kind)]);
    // A profile, a company, an article, a kind LinkedIn does not have, something tacked on, or somebody else's site: no frame.
    for (const none of [
      "https://www.linkedin.com/company/restor-eco",
      "https://www.linkedin.com/in/somebody",
      "https://www.linkedin.com/pulse/a-title-somebody-abcd",
      "https://www.linkedin.com/posts/somebody_no-number-here",
      "https://www.linkedin.com/posts/somebody/more_activity-7158813794578624512-abCD",
      "https://www.linkedin.com/feed/update/urn:li:evil:7158813794578624512",
      "https://www.linkedin.com/feed/update/urn:li:activity:7158813794578624512%22%3E%3Cscript%3E",
      "https://www.linkedin.com/feed/update/%E0%A4%A",
      "https://linkedin.com.evil.example/posts/a_activity-7158813794578624512-abCD",
      "http://www.linkedin.com/posts/a_activity-7158813794578624512-abCD",
      "https://x.com/ember_energy",
      "https://x.com/i/spaces/1abc",
    ]) expect([none, streamFrom(none)?.embed ?? null]).toEqual([none, null]);
    // The card knows which it is: a post opens here, a page only goes there.
    expect(mediaFrom(owid)).toEqual({ url: owid, site: "linkedin", who: "ourworldindata", what: "Post on LinkedIn", opens: true });
    expect(mediaFrom("https://www.linkedin.com/company/restor-eco")).toEqual({ url: "https://www.linkedin.com/company/restor-eco", site: "linkedin", who: "restor-eco", what: "On LinkedIn" });
    expect(mediaFrom("https://x.com/ember_energy")).toEqual({ url: "https://x.com/ember_energy", site: "x", who: "@ember_energy", what: "On X" });
    // A link that does not say whose post it is names nobody.
    expect(mediaFrom("https://www.linkedin.com/feed/update/urn:li:activity:7158813794578624512")).toEqual({ url: "https://www.linkedin.com/feed/update/urn:li:activity:7158813794578624512", site: "linkedin", who: undefined, what: "Post on LinkedIn", opens: true });
    expect(mediaFrom("https://www.linkedin.com/posts/activity-7158813794578624512-abCD")?.who).toBeUndefined();
    // A film is not a post. It gets a play button and a place in the guide; a post gets neither.
    expect(streamFrom("https://youtu.be/abc123")).toEqual({ site: "YouTube", url: "https://youtu.be/abc123", embed: "https://www.youtube-nocookie.com/embed/abc123" });
  });

  it("puts each world day on the calendar once, with a real date and its source", () => {
    const days = worldDays(2026);
    expect(new Set(days.map((d) => d.id + d.title)).size).toBe(days.length);
    for (const d of days) {
      expect(new Date(d.starts).toISOString().slice(0, 10)).toBe(d.starts);
      expect(d.join).toMatch(/^https:\/\//);
    }
  });
});
