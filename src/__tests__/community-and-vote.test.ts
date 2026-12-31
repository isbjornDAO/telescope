import { CHECKED, latestNews, shortDate, teamOf, upcomingVisits } from "@/lib/organisations";
import { countRanked } from "@/lib/ranked";
import { STORIES } from "@/lib/stories";
import { totals } from "@/lib/treasury";
import { MIN_VOTES, QUESTION, resultOf } from "@/lib/vote";
import organisations from "@/lib/organisations.json";

const many = (n: number, ballot: string[]) => Array.from({ length: n }, () => ballot);

describe("ranked choice", () => {
  const abc = ["a", "b", "c"];
  it("gives it to a first round majority", () => {
    expect(countRanked([...many(3, ["a"]), ["b"]], abc)).toMatchObject({ winner: "a" });
  });
  it("moves votes on when a choice goes out", () => {
    const { winner, rounds } = countRanked([...many(4, ["a"]), ...many(3, ["b"]), ...many(2, ["c", "b"])], abc);
    expect(winner).toBe("b");
    expect(rounds[0].out).toBe("c");
    expect(rounds[1].counts).toEqual({ a: 4, b: 5 });
  });
  it("does not let list order settle a tie", () => {
    expect(countRanked([["a"], ["b"]], ["a", "b"]).winner).toBeNull();
    expect(countRanked([["b"], ["a"]], ["b", "a"]).winner).toBeNull();
  });
  it("copes with used up, repeated and unknown choices", () => {
    expect(countRanked([], abc)).toEqual({ winner: null, rounds: [] });
    expect(countRanked([["x"], ["a", "a"]], abc).winner).toBe("a");
  });
});

describe("what a vote gives away", () => {
  const [first, second] = QUESTION.options.map((o) => o.id);
  const before = new Date(Date.parse(QUESTION.closes) - 1);
  const after = new Date(QUESTION.closes);
  it("shows only the number of votes while open", () => {
    expect(resultOf(QUESTION, many(20, [first]), before)).toEqual({ votes: 20, open: true, firstChoices: null, winner: null });
  });
  it("keeps a small vote private even after it closes", () => {
    expect(resultOf(QUESTION, many(MIN_VOTES - 1, [first]), after)).toMatchObject({ firstChoices: null, winner: null });
  });
  it("shows totals and a winner once closed", () => {
    expect(resultOf(QUESTION, [...many(4, [second]), [first]], after)).toMatchObject({ open: false, winner: second, firstChoices: { [second]: 4, [first]: 1 } });
  });
});

describe("organisations", () => {
  it("only names teams that have a story", () => {
    const ids = STORIES.map((s) => s.id);
    expect(Object.keys(organisations.teams).filter((id) => !ids.includes(id))).toEqual([]);
  });
  it("links every fact to a page", () => {
    for (const { id } of STORIES) {
      const { stats = [], news = [], plan, visit } = teamOf(id);
      for (const url of [...stats.map((s) => s.src), ...news.map((n) => n.url), plan?.url, visit?.url]) if (url !== undefined) expect(url).toMatch(/^https:\/\//);
    }
  });
  it("puts new news first and none from the future", () => {
    const dates = latestNews().map((n) => n.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(dates[0] <= CHECKED).toBe(true);
  });
  it("drops trips that have started", () => {
    expect(upcomingVisits("2027-01-30").length).toBeGreaterThan(0);
    expect(upcomingVisits("2099-01-01")).toEqual([]);
  });
  it("writes dates with and without a day", () => {
    expect(shortDate("2026-12-08")).toBe("8 Dec 2026");
    expect(shortDate("2026-09")).toMatch(/^Sept? 2026$/);
  });
});

it("adds up the treasury", () => {
  expect(totals([])).toEqual({ came: 0, went: 0, left: 0 });
  const line = (usd: number) => ({ date: "2027-01-01", what: "x", usd, receipt: "https://example.org" });
  expect(totals([line(100), line(-30)])).toEqual({ came: 100, went: 30, left: 70 });
});
