import {
  assertSingleLive,
  meetsMinWordCount,
  nextLiveAfterClose,
  wordCount,
} from "@/lib/world/research";
import { KNOWN_PROJECTS } from "@/components/projects/tile";
import { project, RAD } from "@/lib/earth";
import { OPEN_PROJECTS, TEAM_PROJECTS } from "@/lib/open-projects";
import { BALL, CLOSE, frame, spread, widthOf, type Point } from "@/lib/project-map";
import { STORIES } from "@/lib/stories";
import { BUILDER_TOPICS, groupByTopic, initialsOf, isBuilderColumn, isBuilderKind, isBuilderTopic, matchesProject, namedFirst, shelvesOf, topicOf, topicTiles } from "@/lib/world/builder-board";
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
      const shelves = shelvesOf(t.cards);
      expect(shelves.reduce((n, s) => n + s.cards.length, 0)).toBe(t.count);
      expect(shelves.map((s) => s.cards.length)).toEqual(shelves.map((s) => s.cards.length).sort((a, b) => b - a));
    }
    // The same place on the line every time, however many are left.
    expect(topicTiles(cards.slice(40)).map((t) => t.topic)).toEqual(BUILDER_TOPICS.filter((topic) => cards.slice(40).some((c) => c.topic === topic)));
    expect(topicTiles([])).toEqual([]);
  });

  it("finds a project by any of its words", () => {
    const whales = cards.filter((p) => matchesProject(p, "whale photo"));
    expect(whales.map((p) => p.id)).toEqual(["happywhale"]);
    expect(cards.filter((p) => matchesProject(p, " "))).toHaveLength(cards.length);
    for (const word of ["solar", "bird", "reef", "satellite", "farm", "so"]) expect(cards.filter((p) => matchesProject(p, word)).length).toBeGreaterThan(1);
  });

  it("finds it when people use another word for it", () => {
    const found = (asked: string) => cards.filter((p) => matchesProject(p, asked));
    expect(found("whales").map((p) => p.id)).toContain("happywhale");
    expect(found("whales")).toEqual(found("whale"));
    for (const [asked, topic] of [["recycling", "waste"], ["CO2", "air"], ["co₂", "air"], ["animals", "wildlife"], ["sea", "oceans"], ["trees", "forests"]] as const)
      expect(cards.filter((p) => p.topic === topic).every((p) => matchesProject(p, asked))).toBe(true);
    expect(found("open source").length).toBeGreaterThan(50);
    expect(found("ai").every((p) => p.topic !== "waste" || / ai/i.test(` ${p.title} ${p.line}`))).toBe(true);
  });

  it("puts the one with that name first", () => {
    for (const p of cards) expect(namedFirst(cards.filter((c) => matchesProject(c, p.title)), p.title).slice(0, 3)).toContain(p);
  });

  it("names a project without a logo in two letters", () => {
    expect(["Global Fishing Watch", "farmOS", "En-ROADS", "!"].map(initialsOf)).toEqual(["GF", "Fa", "ER", "?"]);
    expect(["The Nature Conservancy", "Department of Conservation NZ", "The Of"].map(initialsOf)).toEqual(["NC", "DC", "TO"]);
  });

  it("lists a team once, only with a story here, and a known topic, kind and shelf for everything", () => {
    expect(new Set(TEAM_PROJECTS.map((t) => t.id)).size).toBe(TEAM_PROJECTS.length);
    for (const t of TEAM_PROJECTS) expect(STORIES.map((s) => s.id)).toContain(t.id);
    expect(new Set(cards.map((p) => p.id)).size).toBe(cards.length);
    for (const p of cards) {
      expect(isBuilderTopic(p.topic) && isBuilderKind(p.kind)).toBe(true);
      expect(p.sub).toBeTruthy();
      for (const link of [p.open?.url, p.open?.code, p.open?.help, p.open?.video]) if (link) expect(webAddress.safeParse(link).success).toBe(true);
    }
    // A thing listed twice under two names is the mistake that is easy to make here.
    expect(new Set(OPEN_PROJECTS.map((p) => p.url)).size).toBe(OPEN_PROJECTS.length);
    expect(new Set(cards.map((p) => p.title.toLowerCase())).size).toBe(cards.length);
  });

  it("shows no number without a page that says it, and no home off the map", () => {
    for (const p of cards) {
      if (p.fact) {
        expect(p.fact.src).toMatch(/^https:\/\//);
        expect(p.fact.n).toBeGreaterThan(0);
        expect(p.fact.num).toMatch(/\d/);
        expect(p.fact.num + p.fact.unit).not.toMatch(/[%$£€]/);
      }
      if (p.home) {
        const [lat, lon] = p.home.at;
        expect(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && p.home.country.length > 1).toBe(true);
      }
    }
  });
});

describe("the map of projects", () => {
  const placed = KNOWN_PROJECTS.flatMap((p) => (p.home ? [{ at: p.home.at, width: widthOf(p.fact?.n, true) }] : []));
  const apart = (a: Point, b: Point) => Math.acos(Math.min(1, project(a, b).z)) / RAD;

  it("makes a bigger number a wider circle, and no number a dot", () => {
    const widths = [undefined, 20, 600, 14_000, 7_000_000, 12_200_000_000];
    for (const many of [true, false]) {
      const drawn = widths.map((n) => widthOf(n, many));
      expect(drawn).toEqual(Array.from(new Set(drawn)).sort((a, b) => a - b));
    }
  });

  it("never covers one circle with another, and keeps each near its own town", () => {
    for (const zoom of [1, CLOSE]) {
      const out = spread(placed, zoom);
      const reach = (width: number) => (width / (BALL * zoom)) / RAD;
      out.forEach((a, i) => {
        expect(apart(a, placed[i].at)).toBeLessThan(15 / zoom);
        out.slice(i + 1).forEach((b, j) => expect(apart(a, b)).toBeGreaterThan((reach(placed[i].width) + reach(placed[i + 1 + j].width)) * 0.97));
      });
    }
  });

  it("leaves the picked one exactly on its town", () => {
    const [held] = spread(placed.map((s, i) => ({ ...s, held: i === 0 })));
    expect(apart(held, placed[0].at)).toBeLessThan(0.01);
  });

  it("closes in on one country, and turns the whole Earth for many", () => {
    const uk = frame([{ at: [51.5, -0.1], width: 30 }, { at: [53.1, -4.2], width: 20 }]);
    expect(uk.zoom).toBeGreaterThan(2);
    expect(apart(uk.at, [52.3, -2])).toBeLessThan(3);
    expect(frame(placed).zoom).toBe(1);
    expect(frame([]).zoom).toBe(1);
  });
});
