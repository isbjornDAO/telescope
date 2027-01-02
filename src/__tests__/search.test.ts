import { EVERY_TEAM } from "@/lib/partners";
import { GO_TO, closeness, grouped, searchEntries, siteEntries, type Found } from "@/lib/search";

const found = (title: string, note = "", kind: Found["kind"] = "Projects"): Found => ({ kind, title, note, href: `/${title}` });
const titles = (list: Found[]) => list.map((f) => f.title);

describe("search", () => {
  it("puts the exact name first, then names that start with it, then the rest", () => {
    const list = [found("Open Oceans"), found("Reef watch", "Oceans and reefs"), found("Oceans Alive"), found("Oceans")];
    expect(titles(searchEntries(list, "oceans"))).toEqual(["Oceans", "Oceans Alive", "Open Oceans", "Reef watch"]);
  });

  it("looks past accents, capitals and punctuation", () => {
    expect(titles(searchEntries([found("Marée d'été")], "maree dete"))).toEqual(["Marée d'été"]);
    expect(closeness(found("Global Fishing Watch"), "FISHING, global")).toBe(2);
  });

  it("guesses at a misspelt name, but only when nothing matches as typed", () => {
    const list = [found("Calendar"), found("Shop")];
    expect(titles(searchEntries(list, "calender"))).toEqual(["Calendar"]);
    expect(searchEntries(list, "zzqqxx")).toEqual([]);
    expect(searchEntries(list, "sh")).toHaveLength(1);
  });

  it("shows the group with the closest answer first, six to a group", () => {
    const many = Array.from({ length: 9 }, (_, i) => found(`Solar ${i}`));
    const groups = grouped([...many, found("Solar", "", "Communities")], "solar");
    expect(groups.map(([kind, list]) => [kind, list.length])).toEqual([["Communities", 1], ["Projects", 6]]);
  });

  it("knows the days the whole world marks, each once and never a past one", () => {
    const days = siteEntries("2026-12-31", EVERY_TEAM).filter((e) => e.kind === "Events");
    expect(searchEntries(days, "polar bear")).toEqual([{ kind: "Events", title: "International Polar Bear Day", note: "27 Feb 2027", href: "/calendar" }]);
    expect(new Set(titles(days)).size).toBe(days.length);
  });

  it("finds every page by its name, and only offers the open ones before you type", () => {
    const entries = siteEntries("2026-12-31", EVERY_TEAM);
    for (const page of ["Stories", "Community", "Official", "Projects", "Tournaments", "TV", "Events", "Shop", "Research", "Vote", "Treasury"]) {
      expect(searchEntries(entries, page).some((e) => e.kind === "Pages" && e.title === page)).toBe(true);
    }
    expect(titles(GO_TO)).not.toEqual(expect.arrayContaining(["Research"]));
  });
});
