import days from "./climate-days.json";
import { upcomingVisits } from "./organisations";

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

export const trips = (): Happening[] =>
  upcomingVisits("").map((v) => ({
    id: `trip-${v.story.id}-${v.from}`,
    kind: "trip",
    title: v.title,
    starts: v.from,
    ends: v.to,
    by: v.host ?? v.story.by,
    text: v.what,
    talk: `/community?about=${encodeURIComponent(`trip:${v.story.id}:${v.from}`)}`,
  }));

/** The days people everywhere mark, this year and next, and the summits with their own dates. */
export const worldDays = (year = new Date().getFullYear()): Happening[] => [
  ...[year, year + 1].flatMap((y) => days.everyYear.map((d) => ({ ...d, starts: `${y}-${d.on}`, ends: `${y}-${d.on}` }))),
  ...days.once,
].map(({ title, by, text, url, board, starts, ends }) => ({ id: `day-${starts}`, kind: "day", title, by, text, starts, ends, join: url, talk: `/community?board=${board}` }));

/** Still to come, or on now, soonest first. A trip that has left can't be joined. */
export const comingUp = (all: Happening[], now = Date.now()): Happening[] =>
  all
    .filter((h) => h.onNow || when(h.starts).getTime() > now)
    .sort((a, b) => when(a.starts).getTime() - when(b.starts).getTime());

/** What is on during one day. A trip covers every day it runs. */
export function onDay(all: Happening[], day: string): Happening[] {
  return all.filter((h) => {
    const from = dayKey(when(h.starts));
    return h.kind !== "event" ? from <= day && day <= (h.ends ?? from) : from === day;
  });
}
