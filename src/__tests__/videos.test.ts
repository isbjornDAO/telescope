import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { forumDb, newId } from "./fake-db";

const db = forumDb();
jest.mock("@/env", () => ({ env: {}, serverFeatures: () => ({ discordLogin: false }) }));
jest.mock("@/lib/prisma", () => ({ prisma: db }));
jest.mock("next/cache", () => ({ unstable_cache: (work: unknown) => work }));
process.env.WORLD_ENCRYPTION_KEY = "test-key-for-forum-tests-only";

import { listVideos, stillOf } from "@/lib/forum/videos";
import { channelOf, channelTitle, pictureOf, videoIn } from "@/lib/videos";
import list from "@/lib/videos.json";

const ANA = "0x00000000000000000000000000000000000000aa";
const ELDERS = { kind: "attributes", require: [{ attr: "nodeType", atLeast: "ELDER" }] };
const link = (id: string) => `https://www.youtube.com/watch?v=${id}`;
const oembed = jest.fn<any>();

function share(comment: string, fields: object = {}, post: object = {}) {
  const id = newId();
  const at = new Date(Date.UTC(2026, 11, 30, 10, db.thread.rows.length));
  db.thread.rows.push({ id, boardId: "b1", subject: null, bumpedAt: at, createdAt: at, audience: null, ownerAddress: ANA, about: null, ...fields });
  db.post.rows.push({ id: newId(), threadId: id, comment, imageHash: null, walletAddress: ANA, posterId: "abcd1234", isOp: false, anonymous: true, audience: null, createdAt: at, ...post });
  return id;
}

/** So many minutes from now. */
const later = (minutes: number) => {
  const at = Date.now() + minutes * 60_000;
  jest.spyOn(Date, "now").mockReturnValue(at);
};

afterEach(() => void jest.restoreAllMocks());
beforeEach(() => {
  for (const t of ["board", "thread", "post", "liveEvent", "user"] as const) db[t].rows.length = 0;
  db.board.rows.push({ id: "b1", name: "wildlife", title: "Wildlife", audience: null });
  db.user.rows.push({ id: "u1", address: ANA, handle: "ana", username: null, discordId: null, level: 1, xp: 0, coins: 0, crewMemberships: [] });
  oembed.mockReset().mockRejectedValue(new Error("offline"));
  global.fetch = oembed as never;
});

describe("videos on the calendar", () => {
  it("puts what people shared first, then the picks", async () => {
    const id = share(`Dark all day\n\n${link("aaaaaaaaaaa")}`);
    share("no video in this one");
    const videos = await listVideos();
    expect(videos[0]).toMatchObject({ id, threadId: id, title: "Dark all day", replies: 0 });
    expect(videos.slice(1).map((v) => v.id)).toEqual(list.picks.map((p) => `pick-${p.id}`));
  });

  it("never lists a video its reader may not open, or says who shared one anonymously", async () => {
    share(link("aaaaaaaaaaa"), { audience: ELDERS });
    share(link("bbbbbbbbbbb"), {}, { audience: ELDERS });
    share(link("ccccccccccc"));
    const said = JSON.stringify(await listVideos());
    expect(said).not.toContain("aaaaaaaaaaa");
    expect(said).not.toContain("bbbbbbbbbbb");
    expect(said).toContain("ccccccccccc");
    expect(said.toLowerCase()).not.toContain(ANA);
    expect(said).not.toContain('"ana"');
  });

  it("only counts a video in the first post, and leaves events to the calendar", async () => {
    const talk = share("What should we watch?");
    db.post.rows.push({ id: newId(), threadId: talk, comment: link("ddddddddddd"), walletAddress: ANA, posterId: "x", audience: null, anonymous: true, createdAt: new Date() });
    const event = share(link("eeeeeeeeeee"));
    db.liveEvent.rows.push({ id: newId(), title: "AMA", text: "", startsAt: new Date(), endsAt: new Date(), threadId: event, cancelled: false });
    expect((await listVideos()).every((v) => v.id.startsWith("pick-"))).toBe(true);
  });

  it("shows a pick once when somebody has shared it", async () => {
    const pick = list.picks[0].id;
    const id = share(`https://youtu.be/${pick}`);
    const same = (await listVideos()).filter((v) => v.url!.includes(pick));
    expect(same).toMatchObject([{ id, channel: list.picks[0].channel }]);
  });

  it("leaves a site that does not answer alone for ten minutes", async () => {
    await listVideos();
    oembed.mockClear();
    await listVideos();
    expect(oembed).not.toHaveBeenCalled();
    later(11);
    await listVideos();
    expect(oembed).toHaveBeenCalled();
  });

  it("uses the site's own title and channel, keeps a pick's calm title, and drops what was taken down", async () => {
    later(30);
    const gone = list.picks[1].id;
    share(`wow\n${link("aaaaaaaaaaa")}`);
    oembed.mockImplementation(async (url: string) => (url.includes(gone) ? { ok: false, status: 404 } : { ok: true, status: 200, json: async () => ({ title: "Real title", author_name: "Real channel" }) }));
    const videos = await listVideos();
    expect(videos).toHaveLength(list.picks.length);
    expect(videos[0]).toMatchObject({ title: "Real title", by: "Real channel" });
    expect(videos[1]).toMatchObject({ title: list.picks[0].title, by: "Real channel" });
  });
});

describe("still pictures", () => {
  it("come only from the two sites, by id", async () => {
    expect(pictureOf(link("aaaaaaaaaaa"))).toBe("/api/videos/picture/youtube/aaaaaaaaaaa");
    expect(pictureOf("https://vimeo.com/51589462")).toBe("/api/videos/picture/vimeo/51589462");
    expect(pictureOf("https://www.twitch.tv/somebody")).toBeNull();
    expect(pictureOf(null)).toBeNull();
    expect(await stillOf("youtube", "../../secrets")).toBeNull();
    expect(await stillOf("elsewhere", "aaaaaaaaaaa")).toBeNull();
    oembed.mockResolvedValue({ ok: true, status: 200, json: async () => ({ thumbnail_url: "http://169.254.169.254/latest" }) });
    expect(await stillOf("vimeo", "51589462")).toBeNull();
  });
});

it("takes a title from the words beside the link", () => {
  expect(videoIn(`Night walk\nmore\n${link("aaaaaaaaaaa")}`)).toEqual({ url: link("aaaaaaaaaaa"), words: "Night walk" });
  expect(videoIn(link("aaaaaaaaaaa"))?.words).toBe("");
  expect(videoIn("https://x.com/somebody/status/1")).toBeNull();
  expect(videoIn("https://www.linkedin.com/posts/somebody_activity-7158813794578624512-abCD")).toBeNull();
});

it("plays a shared video on its topic's channel, and the rest on Community's", () => {
  expect(channelOf("oceans")).toBe("oceans");
  expect(channelTitle(channelOf("tech"))).toBe("Community");
});

it("gives every pick a channel of its own and a real video id", () => {
  for (const p of list.picks) {
    expect(channelTitle(p.channel)).not.toBe("Community");
    expect(p.id).toMatch(/^[\w-]{11}$/);
  }
  expect(new Set(list.picks.map((p) => p.id)).size).toBe(list.picks.length);
});
