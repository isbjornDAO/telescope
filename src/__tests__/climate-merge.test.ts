import { describe, expect, it } from "@jest/globals";
import { FORUM_BOARDS, missingBoards, presentBoards } from "@/lib/forum-boards";
import { STORIES, searchStories, storyBoard } from "@/lib/stories";
import { STORY_ART } from "@/components/stories/story-art-data";

describe("stories", () => {
  it("each has a source, body text, its own art and a real board", () => {
    const boards = FORUM_BOARDS.map((b) => b.name);
    for (const s of STORIES) {
      expect(s.src).toBeTruthy();
      expect(s.body.length).toBeGreaterThan(0);
      expect(STORY_ART[s.art]).toBeTruthy();
      expect(boards).toContain(storyBoard(s));
    }
  });

  it("search needs every word and respects the topic", () => {
    expect(searchStories("coral reefs").map((s) => s.id)).toContain("coral");
    expect(searchStories("coral zzz")).toEqual([]);
    expect(searchStories("", "Forests").every((s) => s.cat === "Forests")).toBe(true);
  });
});

describe("boards", () => {
  const row = (name: string) => ({ name, title: "old", description: "old", id: name });

  it("adds only what is missing", () => {
    expect(missingBoards(["gen", "tech"]).map((b) => b.name)).not.toContain("gen");
    expect(missingBoards(FORUM_BOARDS.map((b) => b.name))).toEqual([]);
  });

  it("hides retired boards, retitles known ones, keeps custom ones last", () => {
    const shown = presentBoards([row("custom"), row("defi"), row("energy"), row("gen")]);
    expect(shown.map((b) => b.name)).toEqual(["gen", "energy", "custom"]);
    expect(shown[1]).toMatchObject({ id: "energy", title: "Energy" });
    expect(shown[2].title).toBe("old");
  });
});
