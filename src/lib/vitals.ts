import last from "./vitals.json";

/**
 * How the planet is doing now: four numbers, each read from the open file of whoever measures it.
 * Everything here turns such a file into a number and can be tried without the network. `vitals-live.ts` asks for them.
 */
export type VitalId = "heat" | "ice" | "co2" | "power";

/** `good` says whether the way it is going is good news. `at` is when it was measured: a year, a month, a day or a moment. */
export interface Vital {
  id: VitalId;
  name: string;
  value: string;
  unit: string;
  change: string;
  /** Which way it is going. Null where the words say something else, like what gas gives. */
  up: boolean | null;
  good: boolean;
  by: string;
  at: string;
  url: string;
  /** The whole year up to that day, in a few words. */
  year?: string;
}

/** Read by hand, with their own dates. They stand in when a source does not answer. */
export const LAST_KNOWN: Vital[] = last.list as Vital[];

const DAY = 86_400_000;
const USUAL = [1991, 2020] as const;
/** The days of a week: one reading jumps about with the weather. */
const WEEK = 7;

/** One reading a day, oldest first. */
export interface Reading { day: string; value: number }

const two = (n: number) => String(n).padStart(2, "0");
const isoDay = (y: number, m: number, d: number) => `${y}-${two(m)}-${two(d)}`;
const mean = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / list.length;
const newest = <T>(list: T[]): T => {
  if (!list.length) throw new Error("No readings in the file");
  return list[list.length - 1];
};
const rows = (csv: string) => csv.split(/\r?\n/).filter((line) => line && !line.startsWith("#")).map((line) => line.split(",").map((cell) => cell.trim()));

/** Copernicus, one line a day: date, temperature, what is usual for that day, the difference, status. */
export function heatFrom(csv: string): Vital {
  const days = rows(csv).filter(([day, t, , off]) => /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(parseFloat(t)) && Number.isFinite(parseFloat(off)));
  const [day, t, , off] = newest(days);
  const gap = parseFloat(off);
  const so = mean(days.filter(([d]) => d.slice(0, 4) === day.slice(0, 4)).map((cells) => parseFloat(cells[3])));
  return {
    id: "heat",
    name: "The whole Earth",
    value: parseFloat(t).toFixed(1),
    unit: "°C",
    change: `${Math.abs(gap).toFixed(1)} °C ${gap < 0 ? "below" : "above"} usual`,
    up: gap >= 0,
    good: gap < 0,
    by: "Copernicus",
    at: day,
    url: "https://pulse.climate.copernicus.eu/",
    year: `${day.slice(0, 4)}${day.endsWith("12-31") ? " was" : " so far:"} ${Math.abs(so).toFixed(1)} °C ${so < 0 ? "cooler" : "hotter"} than usual`,
  };
}

/** Lines that start with year, month, day. The reading is in column `at`. Gaps are negative numbers, so they are left out. */
export const readingsFrom = (csv: string, at: number): Reading[] =>
  rows(csv).flatMap((cells) => {
    const [y, m, d] = cells.slice(0, 3).map(Number);
    const value = parseFloat(cells[at]);
    return y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31 && value > 0 ? [{ day: isoDay(y, m, d), value }] : [];
  });

/** NSIDC's daily extent, beside the average of the same day from 1991 to 2020. */
export function iceFrom(csv: string): Vital {
  const all = readingsFrom(csv, 3);
  const now = newest(all);
  const same = all.filter(({ day }) => day.slice(5) === now.day.slice(5) && Number(day.slice(0, 4)) >= USUAL[0] && Number(day.slice(0, 4)) <= USUAL[1]);
  if (!same.length) throw new Error("Nothing to compare the ice with");
  const gap = Math.round((now.value / mean(same.map((r) => r.value)) - 1) * 100);
  return {
    id: "ice",
    name: "Arctic sea ice",
    value: now.value.toFixed(1),
    unit: "M km²",
    change: gap ? `${Math.abs(gap)}% ${gap < 0 ? "below" : "above"} usual` : "as usual",
    up: gap > 0,
    good: gap >= 0,
    by: "NSIDC",
    at: now.day,
    url: "https://nsidc.org/data/seaice_index",
  };
}

/** NOAA's daily readings on Mauna Loa: the mean of the last week, beside the same week a year before. */
export function co2From(csv: string): Vital {
  const all = readingsFrom(csv, 4);
  const now = newest(all);
  const end = Date.parse(now.day);
  const week = (until: number) => all.filter(({ day }) => Date.parse(day) <= until && Date.parse(day) > until - WEEK * DAY).map((r) => r.value);
  const before = week(end - 365 * DAY);
  if (!before.length) throw new Error("Nothing to compare the air with");
  const [value, then] = [mean(week(end)), mean(before)];
  return {
    id: "co2",
    name: "CO₂ in the air",
    value: value.toFixed(1),
    unit: "ppm",
    change: `${Math.abs(value - then).toFixed(1)} ${value < then ? "less" : "more"} than a year ago`,
    up: value >= then,
    good: value < then,
    by: "NOAA",
    at: now.day,
    url: "https://gml.noaa.gov/ccgg/trends/",
  };
}

interface Mix { data: { from: string; to: string; generationmix: { fuel: string; perc: number }[] } }

/** Great Britain's power this half hour. The one number here that changes while you look. */
export function powerFrom({ data }: Mix): Vital {
  const of = (...fuels: string[]) => data.generationmix.filter((g) => fuels.includes(g.fuel)).reduce((sum, g) => sum + g.perc, 0);
  if (!data.generationmix.length) throw new Error("No power in the file");
  return {
    id: "power",
    name: "Wind and sun in Britain’s power",
    value: of("wind", "solar").toFixed(0),
    unit: "%",
    change: `gas is ${of("gas").toFixed(0)}%`,
    up: null,
    good: true,
    by: "NESO",
    at: new Date(data.to).toISOString(),
    url: "https://carbonintensity.org.uk/",
  };
}

const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** "Now", "31 Dec", "Nov 2026" or "2025": as exact as the number is. */
export function measured(at: string, now = Date.now()): string {
  if (at.length === 4) return at;
  if (at.length === 7) return MONTH.format(new Date(`${at}-01`));
  if (at.length > 10 && now - Date.parse(at) < 2 * 3_600_000) return "Now";
  return SHORT.format(new Date(at));
}
