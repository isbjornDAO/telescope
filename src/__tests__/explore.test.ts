import { artUrl, findStories, storyDate, storyPoint } from "@/lib/explore/stories";
import { toStoryView } from "@/lib/explore/views";
import { STORIES } from "@/lib/stories";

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
  it("pins every story that has a place, and no worldwide one", () => {
    for (const s of STORIES) expect([s.id, Boolean(storyPoint(s))]).toEqual([s.id, s.place !== "Worldwide"]);
  });

  it("dates only stories that name a month", () => {
    for (const s of STORIES) expect([s.id, Boolean(storyDate(s))]).toEqual([s.id, /^[A-Z][a-z]{2} \d{4}$/.test(s.when)]);
    expect(storyDate(STORIES.find((s) => s.id === "coral")!)?.getMonth()).toBe(8);
  });

  it("draws art as a picture and ignores unknown views", () => {
    expect(artUrl("grid")).toMatch(/^data:image\/svg\+xml,/);
    for (const s of STORIES) {
      const tags = decodeURIComponent(artUrl(s.art)).match(/<[a-z][^>]*>/gi) ?? [];
      for (const tag of tags) {
        const names = (tag.match(/\s[\w:-]+(?==")/g) ?? []).map((n) => n.trim());
        expect([s.art, new Set(names).size]).toEqual([s.art, names.length]);
      }
    }
    expect(toStoryView("globe")).toBe("globe");
    expect(toStoryView("nope")).toBe("list");
    expect(toStoryView(undefined)).toBe("list");
  });
});
