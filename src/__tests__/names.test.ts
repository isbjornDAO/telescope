import { describe, expect, it } from "@jest/globals";
import { cleanName, HANDLE_RE } from "@/lib/names";

describe("cleanName", () => {
  it.each([["Bear", "bear"], ["Māia Rose", "maia_rose"], ["ice-cream 2!", "ice_cream_2"], ["a".repeat(40), "a".repeat(24)]])("turns %j into %j", (typed, name) => {
    expect(cleanName(typed)).toBe(name);
    expect(HANDLE_RE.test(name)).toBe(true);
  });
  it("leaves nothing of a name it cannot write", () => expect(cleanName("🐻")).toBe(""));
});
