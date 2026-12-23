import { bearerKey, cleanKeyName, pointsForAgentReport, cleanTags, isChecked, parseToolUrl, pointsForCheck, shouldPayDocker, slugify, trend, validateDock, valueScore, TOOLKIT } from "@/lib/toolkit/core";
import { samplePayload } from "@/lib/toolkit/sample";

describe("toolkit links", () => {
  it("docks GitHub owner/repo links as repos, whatever the path after", () => {
    const p = parseToolUrl("https://www.github.com/ava-labs/icm-contracts/tree/main/contracts");
    expect(p?.kind).toBe("repo");
    expect(p?.repo).toBe("ava-labs/icm-contracts");
    expect(p?.href).toBe("https://github.com/ava-labs/icm-contracts");
    expect(p?.suggestedName).toBe("icm-contracts");
  });
  it("treats the same repo written differently as one key", () => {
    expect(parseToolUrl("https://github.com/Wevm/Viem.git")?.key).toBe(parseToolUrl("http://github.com/wevm/viem/")?.key);
  });
  it("docks anything else as an app", () => {
    const p = parseToolUrl("https://app.safe.global/");
    expect(p?.kind).toBe("app");
    expect(p?.repo).toBeNull();
  });
  it("refuses non-web and credentialed links", () => {
    expect(parseToolUrl("javascript:alert(1)")).toBeNull();
    expect(parseToolUrl("https://user:pw@example.com")).toBeNull();
    expect(parseToolUrl("not a link")).toBeNull();
    expect(parseToolUrl("https://localhost/x")).toBeNull();
  });
});

describe("toolkit dock form", () => {
  it("needs a line on what it helps with and a known shelf", () => {
    expect(validateDock({ url: "https://dune.com", summary: "short", shelf: "crypto" }).ok).toBe(false);
    expect(validateDock({ url: "https://dune.com", summary: "Write SQL over onchain data", shelf: "memes" }).ok).toBe(false);
    const ok = validateDock({ url: "https://dune.com", summary: "Write SQL over onchain data", shelf: "crypto", tags: "Data, SQL, data, x, y" });
    expect(ok.ok && ok.value.name).toBe("dune");
    expect(ok.ok && ok.value.tags).toEqual(["data", "sql", "x"]);
  });
  it("makes plain slugs and tags", () => {
    expect(slugify("OpenZeppelin Contracts!")).toBe("openzeppelin-contracts");
    expect(cleanTags(["<b>RWA</b>"])).toEqual(["brwab"]);
  });
});

describe("toolkit ranking and points", () => {
  const now = Date.parse("2026-12-24T00:00:00Z");
  it("ranks what people open above what they only upvote", () => {
    const used = valueScore({ uses7d: 50, checks: 3, upvotes: 10, createdAt: "2026-12-01" }, now);
    const voted = valueScore({ uses7d: 0, checks: 3, upvotes: 120, createdAt: "2026-12-01" }, now);
    expect(used).toBeGreaterThan(voted);
  });
  it("lets age slow a tool without burying a busy one under an empty new one", () => {
    const old = valueScore({ uses7d: 40, checks: 5, upvotes: 20, createdAt: "2026-09-01" }, now);
    const fresh = valueScore({ uses7d: 0, checks: 0, upvotes: 0, createdAt: "2026-12-23" }, now);
    expect(old).toBeGreaterThan(fresh);
  });
  it("counts a tool once enough people check it", () => {
    expect(isChecked(TOOLKIT.checksToCount - 1)).toBe(false);
    expect(isChecked(TOOLKIT.checksToCount)).toBe(true);
  });
  it("caps check points per day and pays the docker once", () => {
    expect(pointsForCheck(0)).toBe(TOOLKIT.pointsCheck);
    expect(pointsForCheck(TOOLKIT.checkPointsPerDay)).toBe(0);
    expect(shouldPayDocker(TOOLKIT.checksToCount, false)).toBe(true);
    expect(shouldPayDocker(TOOLKIT.checksToCount + 1, true)).toBe(false);
    expect(shouldPayDocker(TOOLKIT.checksToCount - 1, false)).toBe(false);
  });
  it("reports week-on-week change, and nothing when there is no last week", () => {
    expect(trend(150, 100)).toBe(50);
    expect(trend(10, 0)).toBeNull();
    expect(trend(0, 0)).toBe(0);
  });
});

describe("toolkit sample data", () => {
  it("says it is sample, ranks by value, and every talk item points at a tool", () => {
    const p = samplePayload(Date.parse("2026-12-24T00:00:00Z"));
    expect(p.sample).toBe(true);
    for (let i = 1; i < p.tools.length; i++) expect(p.tools[i - 1].score).toBeGreaterThanOrEqual(p.tools[i].score);
    const slugs = new Set(p.tools.map((t) => t.slug));
    for (const m of p.talk) expect(slugs.has(m.toolSlug)).toBe(true);
  });
});

describe("agent keys", () => {
  it("reads only a well-formed Bearer key", () => {
    const k = "tsk_" + "a1".repeat(24);
    expect(bearerKey(`Bearer ${k}`)).toBe(k);
    expect(bearerKey(`bearer ${k}`)).toBeNull();
    expect(bearerKey("Bearer sk-something")).toBeNull();
    expect(bearerKey(null)).toBeNull();
  });
  it("pays the docker once per other wallet, never for their own agent", () => {
    expect(pointsForAgentReport("0xAA", "0xbb", true)).toBe(TOOLKIT.pointsAgentReport);
    expect(pointsForAgentReport("0xBB", "0xbb", true)).toBe(0);
    expect(pointsForAgentReport("0xaa", "0xbb", false)).toBe(0);
  });
  it("keeps key names plain", () => {
    expect(cleanKeyName("<script>bot</script>")).toBe("scriptbotscript");
    expect(cleanKeyName("")).toBe("My agent");
  });
});
