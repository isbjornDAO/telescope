import { z } from "zod";
import { inWords } from "@/lib/world/api";

const said = (schema: z.ZodTypeAny, value: unknown) => {
  const result = schema.safeParse(value);
  return result.success ? [] : result.error.issues.map(inWords);
};

describe("inWords", () => {
  it("says what to do, never which field the code calls it", () => {
    const schema = z.object({ title: z.string().min(3).max(20), videoUrl: z.string().url(), summary: z.string() });
    expect(said(schema, { title: "a", videoUrl: "x", summary: "ok" })).toEqual(["The title needs at least 3 characters.", "Check the video link."]);
    expect(said(schema, { title: "a".repeat(30), videoUrl: "https://a.org" })).toEqual(["Keep the title under 21 characters.", "Add the summary."]);
  });

  it("keeps a sentence we wrote ourselves", () => {
    expect(said(z.object({ link: z.string().url("Paste the whole link") }), { link: "x" })).toEqual(["Paste the whole link."]);
  });

  it("never names what the page fills in by itself", () => {
    const schema = z.object({ target: z.string().min(1), projectId: z.string(), kind: z.enum(["a", "b"]), startsAt: z.string(), about: z.object({ boardSlug: z.string() }) });
    expect(said(schema, { kind: "c", about: {} })).toEqual(["That did not work. Try again.", "That did not work. Try again.", "That did not work. Try again.", "Add the start time.", "That did not work. Try again."]);
  });

  it("still says something useful without a field", () => {
    expect(said(z.string(), undefined)).toEqual(["Something is missing. Check what you filled in."]);
  });
});
