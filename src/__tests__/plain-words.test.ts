import { describe, expect, it } from "@jest/globals";
import { isPlain } from "@/lib/forum/plain";

describe("isPlain", () => {
  it.each(["Has anyone run a heat pump below -20C? Ours keeps icing up.", "Two lines\nand a third.\n\nNew thought (really).", "It costs $990, 3.5% less!"])("shows %j as it is", (text) => {
    expect(isPlain(text)).toBe(true);
  });
  it.each(["**bold**", "see https://example.org", "www.example.org", "- one\n- two", "1. first", "> quote", "`code`", "[b]old[/b]", "a &amp; b", "<b>x</b>", "    code", "me@example.org", "Title\n==="])("reads %j as Markdown", (text) => {
    expect(isPlain(text)).toBe(false);
  });
});
