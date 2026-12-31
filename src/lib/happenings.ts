import { upcomingVisits } from "./organisations";
import { satUrl } from "./sightings";

/** A live event or a trip: everything the calendar and "Coming up" show. */
export interface Happening {
  id: string;
  kind: "event" | "trip";
  title: string;
  /** An exact time for an event, a day (2027-01-31) for a trip. */
  starts: string;
  ends: string | null;
  by: string;
  picture: string | null;
  text?: string;
  place?: string;
  going?: number;
  /** Where people talk about it here. */
  talk?: string;
  /** Its own page here, with the stream and the questions. */
  room?: string;
  /** Where to join, off Telescope. */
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
    picture: e.guildIcon,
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
    picture: satUrl(v.photo ?? v.story.id),
    text: v.what,
    talk: `/community?about=${encodeURIComponent(`trip:${v.story.id}:${v.from}`)}`,
  }));

/** Still to come, or on now, soonest first. A trip that has left can't be joined. */
export const comingUp = (all: Happening[], now = Date.now()): Happening[] =>
  all
    .filter((h) => h.onNow || when(h.starts).getTime() > now)
    .sort((a, b) => when(a.starts).getTime() - when(b.starts).getTime());

/** What is on during one day. A trip covers every day it runs. */
export function onDay(all: Happening[], day: string): Happening[] {
  return all.filter((h) => {
    const from = dayKey(when(h.starts));
    return h.kind === "trip" ? from <= day && day <= (h.ends ?? from) : from === day;
  });
}
