import { findStories, storyDate, timelineOf } from "@/lib/explore/stories";
import { toStoryView } from "@/lib/explore/views";
import { ARTICLES, readsFrom } from "@/lib/reads";
import { photoOf } from "@/lib/story-photos";
import { STORIES } from "@/lib/stories";
import { trendingStories } from "@/lib/trending";

const ids = (query: string, topic?: string) => findStories(query, topic).stories.map((s) => s.id);

describe("story search", () => {
  it("keeps exact matches and does not call them a guess", () => {
    expect(ids("coral reefs")).toContain("coral");
    expect(findStories("coral reefs").guessed).toBe(false);
    expect(ids("")).toHaveLength(STORIES.length);
  });

  it("forgives spelling, inside the chosen topic", () => {
    expect(ids("renwables")).toContain("ember");
    expect(findStories("renwables").guessed).toBe(true);
    expect(ids("chiansaw")).toContain("rfcx");
    expect(ids("corral reefs")).toContain("coral");
    expect(ids("renwables", "Oceans")).not.toContain("ember");
  });

  it("finds nothing for nonsense", () => {
    expect(ids("zzzzqq")).toEqual([]);
    expect(ids("coral zzzzqq")).toEqual([]);
  });
});

describe("story views", () => {
  it("dates only stories that name a month", () => {
    for (const s of STORIES) expect([s.id, Boolean(storyDate(s))]).toEqual([s.id, /^[A-Z][a-z]{2} \d{4}$/.test(s.when)]);
    expect(storyDate(STORIES.find((s) => s.id === "coral")!)?.getMonth()).toBe(8);
  });

  it("ignores unknown views", () => {
    expect(toStoryView("web")).toBe("web");
    expect(toStoryView("nope")).toBe("list");
    expect(toStoryView(undefined)).toBe("list");
  });
});

describe("the timeline", () => {
  it("holds every story once, oldest first, also those that only name a year", () => {
    const stops = timelineOf(STORIES);
    expect(stops.flatMap((s) => s.stories.map((x) => x.id)).sort()).toEqual(STORIES.map((s) => s.id).sort());
    expect(stops[0]).toMatchObject({ year: "2021", month: "Sep" });
    expect(stops.map((s) => s.year)).toEqual([...stops.map((s) => s.year)].sort());
    expect(stops.find((s) => s.year === "2026")?.month).toBeUndefined();
  });
});

describe("trending", () => {
  const first = (...args: Parameters<typeof trendingStories>) => trendingStories(...args)[0];

  it("always shows every story, and makes nothing up when nobody has said a word", () => {
    const quiet = trendingStories(STORIES);
    expect(quiet).toHaveLength(STORIES.length);
    expect(quiet.every((t) => t.why === undefined)).toBe(true);
    expect(quiet[0].story.id).toBe("bilby"); // the newest
  });

  it("puts talk here before what the world reads, and says which it is", () => {
    const reads = { lynx: { week: 3000, before: 1000 }, map: { week: 9000, before: 10000 } };
    expect(first(STORIES, {}, reads)).toMatchObject({ story: { id: "lynx" }, why: { kind: "reads", says: "“Iberian lynx” up 200% on Wikipedia" } });
    expect(trendingStories(STORIES, {}, reads)[1]).toMatchObject({ story: { id: "map" }, why: { says: "9,000 reads of “Polar bear” this week" } });
    expect(first(STORIES, { coral: { said: 1, reacted: 0 } }, reads)).toMatchObject({ story: { id: "coral" }, why: { kind: "talk", says: "1 comment lately" } });
  });

  it("does not call a few extra readers of a small article a wave", () => {
    expect(first(STORIES, {}, { husk: { week: 12, before: 4 }, map: { week: 13000, before: 10000 } }).story.id).toBe("map");
  });

  it("reads Wikipedia's answer, and wants two whole weeks", () => {
    const days = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`2026-12-${10 + i}`, i < n - 8 ? 10 : i === n - 1 ? null : 20]));
    const pages = [{ title: ARTICLES.coral, pageviews: days(17) }, { title: ARTICLES.lynx, pageviews: days(9) }, { title: ARTICLES.map }];
    expect(readsFrom({ query: { pages } })).toEqual({ coral: { week: 140, before: 70 } });
    expect(readsFrom({})).toEqual({});
    expect(Object.keys(ARTICLES).sort()).toEqual(STORIES.map((s) => s.id).sort());
  });
});

it("gives every story a photo the site may use, with its credit", () => {
  for (const { id } of STORIES) {
    const photo = photoOf(id)!;
    expect([id, /^(Public domain|CC0|CC BY(-SA)? \d\.\d)$/.test(photo.licence)]).toEqual([id, true]);
    expect(photo.src).toMatch(/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\//);
    expect(photo.page).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    expect(photo.by.length && photo.what.length).toBeGreaterThan(0);
    if (photo.licence.startsWith("CC")) expect(photo.licenceUrl).toMatch(/^https:\/\/creativecommons\.org\//);
  }
});
