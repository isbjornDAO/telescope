/** One event as a calendar file, for "Remind me". A bare date (2027-01-31) makes it an all-day event. */
export interface CalendarEntry { id: string; name: string; starts: string; ends?: string | null; text?: string; place?: string }

const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const HOUR = 60 * 60 * 1000;

/** Calendar files break on raw commas, semicolons and line ends. */
const clean = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n|\r/g, "\\n");
const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const dayAfter = (d: string) => new Date(Date.parse(d) + 24 * HOUR).toISOString().slice(0, 10);

function times({ starts, ends }: CalendarEntry): string[] {
  if (isDay(starts)) {
    // The last day is not counted in a calendar file, so it names the day after.
    const last = ends && isDay(ends) ? ends : starts;
    return [`DTSTART;VALUE=DATE:${starts.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${dayAfter(last).replace(/-/g, "")}`];
  }
  const from = new Date(starts);
  return [`DTSTART:${stamp(from)}`, `DTEND:${stamp(ends ? new Date(ends) : new Date(from.getTime() + HOUR))}`];
}

/** Their own calendar tells them: a quarter of an hour before, or at nine the morning before a whole day. */
const alarm = ({ name, starts }: CalendarEntry) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${clean(name)}`, `TRIGGER:-${isDay(starts) ? "PT15H" : "PT15M"}`, "END:VALARM"];

export function ics(entry: CalendarEntry, now = new Date()): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Telescope//EN",
    "BEGIN:VEVENT",
    `UID:${clean(entry.id)}@telescope`,
    `DTSTAMP:${stamp(now)}`,
    ...times(entry),
    `SUMMARY:${clean(entry.name)}`,
    ...(entry.text ? [`DESCRIPTION:${clean(entry.text)}`] : []),
    ...(entry.place ? [`LOCATION:${clean(entry.place)}`] : []),
    ...alarm(entry),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Hands the file to the visitor. */
export function saveToCalendar(entry: CalendarEntry) {
  const url = URL.createObjectURL(new Blob([ics(entry)], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${entry.name.replace(/[^\w ]+/g, "").trim() || "event"}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
