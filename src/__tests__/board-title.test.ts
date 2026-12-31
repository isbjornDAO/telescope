import { boardTitle } from "@/lib/board-title";

describe("boardTitle", () => {
  it("names the oldest boards, which were saved without a title", () => {
    expect(["gen", "b", "bridge", "gov"].map((name) => boardTitle({ name, title: null }))).toEqual(["General", "Random", "Newcomers", "Governance & Proposals"]);
  });

  it("keeps a title that was saved, and falls back to the board's own name", () => {
    expect(boardTitle({ name: "gen", title: "Everything" })).toBe("Everything");
    expect(boardTitle({ name: "oceans" })).toBe("oceans");
  });
});
