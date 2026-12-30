import { csvCell, hackathonStage, kindsFor, signupSchema } from "@/lib/hackathon";

const dates = { startsAt: "2027-03-01T00:00:00Z", endsAt: "2027-03-15T00:00:00Z" };
const base = { name: "Ada", email: "Ada@Example.com" };

describe("hackathon", () => {
  it("moves through its stages by date", () => {
    expect(hackathonStage({ startsAt: null, endsAt: null })).toBe("interest");
    expect(hackathonStage(dates, new Date("2027-02-01"))).toBe("upcoming");
    expect(hackathonStage(dates, new Date("2027-03-05"))).toBe("building");
    expect(hackathonStage(dates, new Date("2027-03-15"))).toBe("closed");
  });

  it("takes projects only while building", () => {
    expect(kindsFor("building")).toContain("PROJECT");
    for (const s of ["interest", "upcoming", "closed"] as const) expect(kindsFor(s)).not.toContain("PROJECT");
  });

  it("needs only a name and an email to join", () => {
    expect(signupSchema.parse({ ...base, kind: "BUILDER" })).toMatchObject({
      email: "ada@example.com",
      shareWithSponsors: false,
    });
  });

  it("requires a web link for a project", () => {
    expect(signupSchema.safeParse({ ...base, kind: "PROJECT" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, kind: "PROJECT", link: "javascript:alert(1)" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, kind: "PROJECT", link: "https://example.com" }).success).toBe(true);
  });

  it("defuses spreadsheet formulas in the export", () => {
    expect(csvCell("=1+1")).toBe(`"'=1+1"`);
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });
});
