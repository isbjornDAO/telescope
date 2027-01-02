import {
  assertSingleLive,
  meetsMinWordCount,
  nextLiveAfterClose,
  wordCount,
} from "@/lib/world/research";
import { KNOWN_PROJECTS } from "@/components/projects/tile";
import { COUNTRIES } from "@/lib/countries";
import { project, RAD } from "@/lib/earth";
import { degreesOf, isTile, patchFor, sheetOf, tilesOf } from "@/lib/earth-tiles";
import { GOALS, isFresh, KINDS, rankOf, scoreOf, strengthOf } from "@/lib/impact-score";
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
  const placed = KNOWN_PROJECTS.flatMap((p) => (p.home ? [{ at: p.home.at, width: widthOf(strengthOf(p.fact), KNOWN_PROJECTS.length) }] : []));
  const apart = (a: Point, b: Point) => Math.acos(Math.min(1, project(a, b).z)) / RAD;

  it("makes a higher score a wider circle, and no number the smallest", () => {
    for (const howMany of [100, 30, 3]) {
      const drawn = [undefined, 10, 40, 70, 100].map((score) => widthOf(score, howMany));
      expect(drawn).toEqual(Array.from(new Set(drawn)).sort((a, b) => a - b));
    }
  });

  it("shows every project of every country at once, each big enough for its face", () => {
    for (const country of Array.from(new Set(KNOWN_PROJECTS.flatMap((p) => (p.home ? [p.home.country] : []))))) {
      const there = KNOWN_PROJECTS.filter((p) => p.home?.country === country);
      const spots = there.map((p) => ({ at: p.home!.at, width: widthOf(strengthOf(p.fact), there.length) }));
      const { at, zoom } = frame(spots, COUNTRIES[country]);
      for (const place of spread(spots, zoom)) {
        const seen = project(place, at);
        // Inside the lens, whose edge is at 1.
        expect([country, seen.z > 0 && Math.hypot(seen.x, seen.y) * zoom < 0.93]).toEqual([country, true]);
      }
      if (there.length <= 12) for (const s of spots) expect(s.width).toBeGreaterThanOrEqual(34);
    }
  });

  it("goes to a country with nothing in it", () => {
    expect(frame([], COUNTRIES.Kenya)).toEqual({ at: COUNTRIES.Kenya, zoom: CLOSE });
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

describe("sharp pictures of one country", () => {
  it("covers what the lens shows with a few tiles that exist", () => {
    for (const [name, at] of Object.entries(COUNTRIES)) {
      const patch = patchFor(at, 3.2, 520);
      if (!patch) {
        // Only where every direction meets, close to a pole.
        expect([name, Math.abs(at[0]) > 65]).toEqual([name, true]);
        continue;
      }
      const tiles = tilesOf(patch);
      expect(tiles.length).toBeLessThanOrEqual(20);
      for (const { src } of tiles) expect([src, isTile(...(src.split("/").slice(3).map(Number) as [number, number, number]))]).toEqual([src, true]);
      const [left, top, width, height] = sheetOf(patch);
      const [x, y] = [(at[1] + 180) / 360, (90 - at[0]) / 180];
      expect((((x - left) % 1) + 1) % 1).toBeLessThan(width);
      expect(y > top && y < top + height).toBe(true);
    }
  });

  it("asks for nothing while the whole Earth is in sight, and for fewer on a phone", () => {
    expect(patchFor([50, 10], 1, 520)).toBeNull();
    const phone = patchFor([50, 10], 3.2, 290, 12)!;
    expect(phone.cols * phone.rows).toBeLessThanOrEqual(12);
    expect(degreesOf(5)).toBe(9);
    expect([isTile(5, 19, 39), isTile(5, 20, 0), isTile(5, 0, 40), isTile(6, 0, 0), isTile(4, -1, 0), isTile(4, 1.5, 0)]).toEqual([true, false, false, false, false, false]);
  });
});

describe("this year's impact", () => {
  const fact = (n: number, of: keyof typeof GOALS, year?: number) => ({ num: `${n}`, n, of, unit: "", year, src: "https://example.org" });

  it("gives full points at the goal, and ten fewer for every ten times less", () => {
    for (const [of, { kind, goal }] of Object.entries(GOALS) as [keyof typeof GOALS, (typeof GOALS)[keyof typeof GOALS]][]) {
      const top = KINDS[kind].top;
      expect([goal * 50, goal, goal / 10, goal / 100, goal / 1e30].map((n) => strengthOf(fact(n, of)))).toEqual([top, top, top - 10, top - 20, 1]);
    }
    expect(strengthOf(undefined)).toBeUndefined();
  });

  it("counts only a dated number from this year or last", () => {
    expect([2027, 2026, 2025, 2028, undefined].map((year) => isFresh(fact(5, "people", year), 2027))).toEqual([true, true, false, false, false]);
    expect(scoreOf(fact(5, "people", 2025), 2027)).toBeUndefined();
    const ranked = rankOf(KNOWN_PROJECTS, 2027);
    expect(ranked.length).toBeGreaterThan(20);
    for (const { project: p } of ranked) expect(p.fact!.year).toBeGreaterThanOrEqual(2026);
    expect(ranked.map((r) => r.score)).toEqual(ranked.map((r) => r.score).sort((a, b) => b - a));
  });

  it("gives equal scores the same place", () => {
    const places = rankOf([["a", 1e8], ["b", 1e8], ["c", 1e7]].map(([title, n]) => ({ title: title as string, fact: fact(n as number, "people", 2027) })), 2027);
    expect(places.map((r) => r.place)).toEqual([1, 1, 3]);
  });

  it("knows what every number counts", () => {
    for (const p of KNOWN_PROJECTS) if (p.fact) expect(Object.keys(GOALS)).toContain(p.fact.of);
  });
});
