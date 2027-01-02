import { databaseUrl, previewDatabaseUrl } from "@/lib/database-url";

const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;
const LIVE = "mongodb+srv://u:p%2Fw@cluster0.example.net/vote?retryWrites=true&w=majority";

describe("which database a build talks to", () => {
  it("gives a preview a database of its own, beside the live one", () => {
    expect(previewDatabaseUrl(LIVE)).toBe("mongodb+srv://u:p%2Fw@cluster0.example.net/vote_preview?retryWrites=true&w=majority");
    expect(previewDatabaseUrl("mongodb://localhost:27017/telescope")).toBe("mongodb://localhost:27017/telescope_preview");
    expect(previewDatabaseUrl("mongodb://localhost:27017/")).toBe("mongodb://localhost:27017/test_preview");
  });

  it("does not add the ending twice", () => {
    expect(previewDatabaseUrl(previewDatabaseUrl(LIVE))).toBe(previewDatabaseUrl(LIVE));
  });

  it("leaves the live site and a computer at home alone", () => {
    expect(databaseUrl(env({ DATABASE_URL: LIVE, VERCEL_ENV: "production" }))).toBe(LIVE);
    expect(databaseUrl(env({ DATABASE_URL: LIVE }))).toBe(LIVE);
    expect(databaseUrl(env({}))).toBeUndefined();
  });

  it("never hands a preview the live database", () => {
    expect(databaseUrl(env({ DATABASE_URL: LIVE, VERCEL_ENV: "preview" }))).not.toBe(LIVE);
    expect(databaseUrl(env({ DATABASE_URL: LIVE, VERCEL_ENV: "preview", PREVIEW_DATABASE_URL: "mongodb://other/x" }))).toBe("mongodb://other/x");
  });
});
