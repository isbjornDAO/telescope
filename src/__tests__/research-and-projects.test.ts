import {
  assertSingleLive,
  meetsMinWordCount,
  nextLiveAfterClose,
  wordCount,
} from "@/lib/world/research";
import { KNOWN_PROJECTS } from "@/components/projects/tile";
import { TEAM_PROJECTS } from "@/lib/open-projects";
import { STORIES } from "@/lib/stories";
import { BUILDER_PARTS, groupByTopic, initialsOf, isBuilderColumn, isBuilderKind, isBuilderTopic, mapRows, matchesProject, topicOf, topicTiles } from "@/lib/world/builder-board";
import { webAddress } from "@/lib/world/web-address";

describe("research event succession", () => {
  const events = [
    {
      id: "a",
      status: "LIVE" as const,
      nextEventId: "b",
      deadline: "2026-10-01",
    },
    {
      id: "b",
      status: "QUEUED" as const,
      nextEventId: "c",
      deadline: "2026-11-01",
    },
    {
      id: "c",
      status: "QUEUED" as const,
      nextEventId: null,
      deadline: "2026-12-01",
    },
  ];

  it("promotes nextEventId when closing the live event", () => {
    expect(nextLiveAfterClose(events, "a")).toBe("b");
  });

  it("falls back to earliest queued by deadline", () => {
    const noLink = events.map((e) =>
      e.id === "a" ? { ...e, nextEventId: null } : e
    );
    expect(nextLiveAfterClose(noLink, "a")).toBe("b");
  });

  it("returns null when nothing is queued", () => {
    expect(
      nextLiveAfterClose(
        [{ id: "a", status: "LIVE", nextEventId: null, deadline: "2026-10-01" }],
        "a"
      )
    ).toBeNull();
  });

  it("asserts at most one live", () => {
    expect(assertSingleLive(events)).toBe(true);
    expect(
      assertSingleLive([
        ...events,
        { id: "x", status: "LIVE", nextEventId: null, deadline: "2026-09-01" },
      ])
    ).toBe(false);
  });
});

describe("research word count", () => {
  it("counts whitespace-separated tokens", () => {
    expect(wordCount("one two three")).toBe(3);
    expect(wordCount("  spaced   out  ")).toBe(2);
    expect(wordCount("")).toBe(0);
  });

  it("enforces minimum word count", () => {
    expect(meetsMinWordCount("a b c", 3)).toBe(true);
    expect(meetsMinWordCount("a b", 3)).toBe(false);
  });
});

describe("projects board", () => {
  it("knows its topics and stages", () => {
    expect(isBuilderTopic("oceans")).toBe(true);
    expect(isBuilderTopic("GOVERNANCE")).toBe(false);
    expect(isBuilderColumn("BUILDING")).toBe(true);
    expect(isBuilderColumn("DONE")).toBe(false);
  });

  it("opens cards from the older site under the nearest topic", () => {
    expect(topicOf({ category: "GOVERNANCE" })).toBe("gov");
    expect(topicOf({ category: "CONSERVATION", topic: null })).toBe("wildlife");
    expect(topicOf({ category: "OTHER" })).toBe("other");
    expect(topicOf({ category: "OTHER", topic: "energy" })).toBe("energy");
  });

  it("groups cards by topic and keeps every topic", () => {
    const groups = groupByTopic([
      { id: "1", topic: "gov" as const },
      { id: "2", topic: "energy" as const },
      { id: "3", topic: "gov" as const },
    ]);
    expect(groups.gov.map((c) => c.id)).toEqual(["1", "3"]);
    expect(groups.energy).toHaveLength(1);
    expect(groups.wildlife).toEqual([]);
  });

  it("only links to web pages", () => {
    expect(webAddress.safeParse("https://example.org/a").success).toBe(true);
    expect(webAddress.safeParse("javascript:alert(1)").success).toBe(false);
    expect(webAddress.safeParse("data:text/html,hi").success).toBe(false);
  });
});

describe("finding a project", () => {
  const cards = KNOWN_PROJECTS;

  it("counts what is really there", () => {
    const tiles = topicTiles(cards);
    expect(tiles.reduce((n, t) => n + t.count, 0)).toBe(cards.length);
    for (const t of tiles) {
      expect(t.cards).toHaveLength(t.count);
      expect(t.parts.reduce((n, p) => n + p.count, 0)).toBe(t.count);
    }
    expect(tiles.map((t) => t.count)).toEqual([...tiles.map((t) => t.count)].sort((a, b) => b - a));
    expect(topicTiles([])).toEqual([]);
  });

  it("splits the map into even rows without losing a topic", () => {
    const tiles = [9, 8, 7, 6, 5, 4, 1].map((count) => ({ count }));
    const rows = mapRows(tiles, 3);
    expect(rows.flatMap((r) => r.tiles)).toEqual(tiles);
    expect(rows.map((r) => r.count)).toEqual([17, 13, 10]);
    expect(mapRows([{ count: 2 }], 3)).toHaveLength(1);
    expect(mapRows([], 3)).toEqual([]);
  });

  it("finds a project by any of its words", () => {
    const whales = cards.filter((p) => matchesProject(p, "whale photo"));
    expect(whales.map((p) => p.id)).toEqual(["happywhale"]);
    expect(cards.filter((p) => matchesProject(p, " "))).toHaveLength(cards.length);
    for (const word of ["solar", "bird", "reef", "satellite", "farm"]) expect(cards.filter((p) => matchesProject(p, word)).length).toBeGreaterThan(1);
  });

  it("names a project without a logo in two letters", () => {
    expect(["Global Fishing Watch", "farmOS", "En-ROADS", "!"].map(initialsOf)).toEqual(["GF", "Fa", "ER", "?"]);
  });

  it("lists a team once, only with a story here, and a known topic, kind and part for everything", () => {
    expect(new Set(TEAM_PROJECTS.map((t) => t.id)).size).toBe(TEAM_PROJECTS.length);
    for (const t of TEAM_PROJECTS) expect(STORIES.map((s) => s.id)).toContain(t.id);
    expect(new Set(cards.map((p) => p.id)).size).toBe(cards.length);
    for (const p of cards) {
      expect(isBuilderTopic(p.topic) && isBuilderKind(p.kind)).toBe(true);
      expect(BUILDER_PARTS).toContain(p.part);
      if (p.open) expect(webAddress.safeParse(p.open.url).success).toBe(true);
    }
  });
});
