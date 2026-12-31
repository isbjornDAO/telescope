import data from "./climate-days.json";
import { upcomingVisits } from "./organisations";
import { STORIES, storyBoard } from "./stories";

/** A live event, a trip or a day the whole world marks: everything the calendar and "Coming up" show. */
export interface Happening {
  id: string;
  kind: "event" | "trip" | "day";
  title: string;
  /** An exact time for an event, a day (2027-01-31) for the rest. */
  starts: string;
  ends: string | null;
  by: string;
  text?: string;
  place?: string;
  going?: number;
  /** Where people talk about it here. */
  talk?: string;
  /** Its own page here, with the stream and the questions. */
  room?: string;
  /** Where to join or read more, off Telescope. */
  join?: string;
  /** What plays here. */
  stream?: string | null;
  /** The satellite photo beside it, by its name in public/sat. */
  photo?: string;
  onNow?: boolean;
  over?: boolean;
}

export interface DiscordEvent {
  id: string;
  name: string;
  description: string | null;
  scheduledStartTime: string;
  scheduledEndTime: string | null;
  guildName: string;
  guildIcon: string | null;
  guildInvite?: string;
  userCount?: number;
  status?: number;
  location?: string;
}

const RUNNING = 2;
const TWO_HOURS = 2 * 60 * 60 * 1000;

/** The visitor's own midnight for a bare date, the exact moment otherwise. */
export function when(at: string): Date {
  const [y, m, d] = at.split("-").map(Number);
  return at.length === 10 ? new Date(y, m - 1, d) : new Date(at);
}

const CLOCK = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
/** "Fri 8 Jan, 19:00", on the visitor's own clock. */
export const clockTime = (at: string) => CLOCK.format(when(at));

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function fromDiscord(e: DiscordEvent, now = Date.now()): Happening {
  const from = Date.parse(e.scheduledStartTime);
  const to = e.scheduledEndTime ? Date.parse(e.scheduledEndTime) : from + TWO_HOURS;
  return {
    id: e.id,
    kind: "event",
    title: e.name,
    starts: e.scheduledStartTime,
    ends: e.scheduledEndTime,
    by: e.guildName,
    text: e.description ?? undefined,
    place: e.location,
    going: e.userCount || undefined,
    join: e.guildInvite,
    onNow: e.status === RUNNING || (now >= from && now <= to),
  };
}

/** Only the trips of these organisations, by their story's id. */
export const trips = (teams: string[]): Happening[] =>
  upcomingVisits("").filter((v) => teams.includes(v.story.id)).map((v) => ({
    id: `trip-${v.story.id}-${v.from}`,
    kind: "trip",
    title: v.title,
    starts: v.from,
    ends: v.to,
    by: v.host ?? v.story.by,
    text: v.what,
    talk: `/community?about=${encodeURIComponent(`trip:${v.story.id}:${v.from}`)}`,
    photo: v.photo ?? v.story.id,
  }));

interface Day { title: string; by: string; text: string; url: string; board: string; starts: string; ends: string; photo?: string }
/** From above: places the same topic is about, one after the other. A day on no topic takes one of these, each with its place and date on record. */
const ANYWHERE = ["map", "moana", "restor", "reefseed"];
const photosOf = (board: string) => STORIES.filter((s) => storyBoard(s) === board).map((s) => s.id);

/** The days people everywhere mark, this year and next, and the meetings with their own dates. */
export function worldDays(year = new Date().getFullYear()): Happening[] {
  const all: Day[] = [...[year, year + 1].flatMap((y) => data.everyYear.map((d) => ({ ...d, starts: `${y}-${d.on}`, ends: `${y}-${d.on}` }))), ...data.once];
  const shown: Record<string, number> = {};
  return all.map(({ title, by, text, url, board, starts, ends, photo }) => {
    const photos = photosOf(board).length ? photosOf(board) : ANYWHERE;
    const next = photo ? 0 : (shown[board] = (shown[board] ?? -1) + 1);
    // Two can start on the same day.
    return { id: `day-${starts}-${title}`, kind: "day", title, by, text, starts, ends, join: url, talk: `/community?board=${board}`, photo: photo ?? photos[next % photos.length] };
  });
}

const soonest = (a: Happening, b: Happening) => when(a.starts).getTime() - when(b.starts).getTime();

/** Still to come, or on now, soonest first. A trip that has left can't be joined. */
export function comingUp(all: Happening[], now = Date.now()): Happening[] {
  const today = dayKey(new Date(now));
  const stillOn = (h: Happening) => (h.kind === "event" ? when(h.starts).getTime() > now : (h.kind === "day" && h.ends ? h.ends : h.starts) >= today);
  return all.filter((h) => h.onNow || stillOn(h)).sort(soonest);
}

/** One day after the other, from this one on, and only days with something on. What began earlier and still runs is on the first. */
export function dayByDay(all: Happening[], from: string, now = Date.now()): { day: string; list: Happening[] }[] {
  const days = new Map<string, Happening[]>();
  for (const h of from < dayKey(new Date(now)) ? [...all].sort(soonest) : comingUp(all, now)) {
    if (dayKey(when(h.ends ?? h.starts)) < from) continue;
    const starts = dayKey(when(h.starts));
    const day = starts < from ? from : starts;
    days.set(day, [...(days.get(day) ?? []), h]);
  }
  return Array.from(days, ([day, list]) => ({ day, list }));
}

/** What is on during one day. A trip covers every day it runs. */
export function onDay(all: Happening[], day: string): Happening[] {
  return all.filter((h) => {
    const from = dayKey(when(h.starts));
    return h.kind !== "event" ? from <= day && day <= (h.ends ?? from) : from === day;
  });
}
