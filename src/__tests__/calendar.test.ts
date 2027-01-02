import { byMonth, comingUp, dayByDay, fromDiscord, onDay, trips, worldDays, type DiscordEvent } from "@/lib/happenings";
import { STORIES } from "@/lib/stories";
import { SIGHTINGS } from "@/lib/sightings";
import meetings from "@/lib/climate-days.json";
import photos from "@/lib/event-photos.json";
import { upcomingVisits } from "@/lib/organisations";
import { ics } from "@/lib/ics";

const event = (over: Partial<DiscordEvent> = {}): DiscordEvent => ({
  id: "1", name: "Reef call", description: null, scheduledStartTime: "2027-02-01T18:00:00.000Z", scheduledEndTime: null, guildName: "Reef folk", guildIcon: null, ...over,
});
const now = Date.parse("2027-02-01T12:00:00Z");

describe("calendar files", () => {
  const read = (s: string) => s.split("\r\n");

  it("gives an event without an end one hour", () => {
    const lines = read(ics({ id: "1", name: "Reef call", starts: "2027-02-01T18:00:00.000Z" }, new Date(now)));
    expect(lines).toContain("DTSTART:20270201T180000Z");
    expect(lines).toContain("DTEND:20270201T190000Z");
  });

  it("makes a trip an all-day event that includes its last day", () => {
    const lines = read(ics({ id: "t", name: "Trip", starts: "2027-01-31", ends: "2027-02-08" }));
    expect(lines).toContain("DTSTART;VALUE=DATE:20270131");
    expect(lines).toContain("DTEND;VALUE=DATE:20270209");
  });

  it("reminds them a quarter of an hour before, or the morning before a whole day", () => {
    expect(read(ics({ id: "1", name: "Reef call", starts: "2027-02-01T18:00:00.000Z" }))).toContain("TRIGGER:-PT15M");
    expect(read(ics({ id: "t", name: "Trip", starts: "2027-01-31" }))).toContain("TRIGGER:-PT15H");
  });

  it("keeps a title from adding lines of its own", () => {
    const text = ics({ id: "1", name: "One, two\nATTENDEE:mailto:x", starts: "2027-02-01" });
    expect(text).toContain("SUMMARY:One\\, two\\nATTENDEE:mailto:x");
    expect(read(text).some((l) => l.startsWith("ATTENDEE"))).toBe(false);
  });
});

describe("what is coming up", () => {
  it("knows an event is on now, with or without an end time", () => {
    const at = Date.parse("2027-02-01T19:00:00Z");
    expect(fromDiscord(event(), at).onNow).toBe(true);
    expect(fromDiscord(event({ scheduledEndTime: "2027-02-01T18:30:00Z" }), at).onNow).toBe(false);
    expect(fromDiscord(event({ status: 2 }), now).onNow).toBe(true);
  });

  it("puts the soonest first and drops what has passed", () => {
    const all = [event({ id: "later", scheduledStartTime: "2027-03-01T10:00:00Z" }), event({ id: "gone", scheduledStartTime: "2027-01-01T10:00:00Z" }), event({ id: "soon" })].map((e) => fromDiscord(e, now));
    expect(comingUp(all, now).map((h) => h.id)).toEqual(["soon", "later"]);
  });

  it("shows a trip on every day it runs, and links it to the talk about it", () => {
    const [trip] = trips(STORIES.map((s) => s.id));
    expect(onDay([trip], trip.starts)).toHaveLength(1);
    expect(onDay([trip], trip.ends!)).toHaveLength(1);
    expect(onDay([trip], "2020-01-01")).toHaveLength(0);
    expect(trip.talk).toMatch(/^\/community\?about=trip%3A/);
  });

  it("names no trip of a team that is not shown", () => {
    expect(trips([])).toEqual([]);
  });

  it("keeps a world day on the calendar until that day is over", () => {
    const earth = worldDays(2027).filter((d) => d.starts === "2027-04-22");
    expect(comingUp(earth, new Date(2027, 3, 22, 23, 30).getTime())).toHaveLength(1);
    expect(comingUp(earth, new Date(2027, 3, 23, 0, 30).getTime())).toHaveLength(0);
  });

  it("gives every world day its own id and a photo", () => {
    const days = worldDays(2027);
    expect(new Set(days.map((d) => d.id)).size).toBe(days.length);
    expect(days.every((d) => d.photo)).toBe(true);
  });

  it("gives a day without a photo of its own one whose place and date are on record", () => {
    const own = new Set(meetings.once.filter((d) => d.photo).map((d) => `day-${d.starts}-${d.title}`));
    const rest = worldDays(2027).filter((d) => !own.has(d.id));
    expect(rest.length).toBeGreaterThan(10);
    for (const d of rest) expect(SIGHTINGS[d.photo!]).toBeTruthy();
  });

  it("knows the place and the date of every photo it shows, so each window can carry its credit", () => {
    for (const d of [...meetings.once, ...meetings.everyYear]) if (d.photo) expect([d.title, Boolean(SIGHTINGS[d.photo])]).toEqual([d.title, true]);
    for (const d of worldDays(2027)) expect([d.title, Boolean(SIGHTINGS[d.photo!])]).toEqual([d.title, true]);
  });
});

describe("the events page in Community", () => {
  it("goes month by month, and what already runs stands in this month", () => {
    const long = { id: "long", kind: "day" as const, title: "A long one", starts: "2027-01-30", ends: "2027-02-03", by: "" };
    const all = [long, fromDiscord(event({ id: "soon" }), now), fromDiscord(event({ id: "march", scheduledStartTime: "2027-03-02T10:00:00Z" }), now)];
    expect(byMonth(all, now).map((m) => [m.month, m.list.map((h) => h.id)])).toEqual([["2027-02", ["long", "soon"]], ["2027-03", ["march"]]]);
  });

  it("says who runs every one of them", () => {
    for (const d of worldDays(2027)) expect([d.title, d.by]).toEqual([d.title, expect.stringMatching(/\w/)]);
  });

  it("shows only photos we may use, each with its maker, its licence and its page", () => {
    const named = [...meetings.once, ...meetings.everyYear, ...upcomingVisits("")].flatMap((d) => ("picture" in d && d.picture ? [d.picture as string] : []));
    expect(named.length).toBeGreaterThan(0);
    for (const name of named) expect(Object.keys(photos)).toContain(name);
    for (const [name, p] of Object.entries(photos)) {
      if (name === "_") continue;
      expect([name, p]).toEqual([name, expect.objectContaining({ what: expect.stringMatching(/\w/), by: expect.stringMatching(/\w/), licence: expect.stringMatching(/^(CC|Public domain)/), page: expect.stringMatching(/^https:\/\/commons\.wikimedia\.org\//) })]);
      expect(new URL((p as { src: string }).src).hostname).toMatch(/^(upload|thumb)\.wikimedia\.org$/);
    }
  });
});

describe("day by day", () => {
  const long = { id: "long", kind: "day" as const, title: "A long one", starts: "2027-01-30", ends: "2027-02-03", by: "" };
  const all = [fromDiscord(event({ id: "evening" }), now), fromDiscord(event({ id: "later", scheduledStartTime: "2027-02-04T10:00:00Z" }), now), long];

  it("starts today, and what is already running is on the first day", () => {
    expect(dayByDay(all, "2027-02-01", now).map((d) => [d.day, d.list.map((h) => h.id)])).toEqual([["2027-02-01", ["long", "evening"]], ["2027-02-04", ["later"]]]);
  });

  it("starts at the day somebody picked", () => {
    expect(dayByDay(all, "2027-02-03", now).map((d) => [d.day, d.list.map((h) => h.id)])).toEqual([["2027-02-03", ["long"]], ["2027-02-04", ["later"]]]);
  });
});
