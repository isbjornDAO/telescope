/** What the drawn sky looks like at an hour of the visitor's own day. Pure, tested. */
type Rgb = [number, number, number];

interface Moment {
  hour: number;
  /** Top, middle and bottom of the sky. White words sit on it, so it never gets pale. */
  sky: [string, string, string];
  stars: number;
  /** Light on the drawn world: brightness, colour strength, and how golden a low sun turns it (0 to 1). */
  light: number;
  colour: number;
  warm: number;
}

const NIGHT = { sky: ["#0e1a3f", "#1b3263", "#2f5682"] as Moment["sky"], stars: 1, light: 0.5, colour: 1.7, warm: 0 };
const DAY = { sky: ["#24609f", "#3178b0", "#3f88b5"] as Moment["sky"], stars: 0, light: 1.06, colour: 1.05, warm: 0 };

const MOMENTS: Moment[] = [
  { hour: 0, ...NIGHT },
  { hour: 5, ...NIGHT },
  { hour: 6.25, sky: ["#2c3a72", "#75507d", "#b4583f"], stars: 0.3, light: 0.84, colour: 1.4, warm: 0.85 },
  { hour: 7.25, sky: ["#34508a", "#87617d", "#ab6530"], stars: 0, light: 1, colour: 1.25, warm: 1 },
  { hour: 8.5, ...DAY },
  { hour: 16.5, ...DAY },
  { hour: 17.5, sky: ["#34508a", "#8a5f74", "#ae6229"], stars: 0, light: 1, colour: 1.25, warm: 1 },
  { hour: 18.75, sky: ["#2b3673", "#7d4a72", "#b8532f"], stars: 0.25, light: 0.82, colour: 1.4, warm: 0.9 },
  { hour: 20.5, ...NIGHT },
  { hour: 24, ...NIGHT },
];

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixHex = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], t))).join(" ")})`;
};

export function skyAt(hour: number): Record<`--sky-${string}`, string> {
  const h = ((hour % 24) + 24) % 24;
  const next = MOMENTS.findIndex((m) => m.hour > h);
  const [a, b] = [MOMENTS[next - 1], MOMENTS[next]];
  const t = (h - a.hour) / (b.hour - a.hour);
  const number = (key: "stars" | "light" | "colour" | "warm") => mix(a[key], b[key], t).toFixed(3);
  return {
    "--sky-top": mixHex(a.sky[0], b.sky[0], t),
    "--sky-middle": mixHex(a.sky[1], b.sky[1], t),
    "--sky-low": mixHex(a.sky[2], b.sky[2], t),
    "--sky-stars": number("stars"),
    "--sky-light": number("light"),
    "--sky-colour": number("colour"),
    "--sky-warm": number("warm"),
  };
}

export type TimeOfDay = "dawn" | "day" | "dusk" | "night";
/** When each part of the day starts. The page turns dark at night and warm at dawn and dusk. */
const STARTS: [number, TimeOfDay][] = [[0, "night"], [6, "dawn"], [8, "day"], [17, "dusk"], [19.5, "night"]];
export const TIME_KEY = "telescope-time";

export const timeOfDay = (hour: number): TimeOfDay => [...STARTS].reverse().find(([from]) => hour >= from)![1];
export const themeOf = (time: TimeOfDay) => (time === "night" ? "dark" : "light");

/** Runs before the first paint, so a night visitor never sees a white flash. Same rule as timeOfDay. */
export const FIRST_LOOK = `try{var d=new Date(),h=d.getHours()+d.getMinutes()/60,t="night";${JSON.stringify(STARTS)}.forEach(function(s){if(h>=s[0])t=s[1]});document.documentElement.dataset.time=t;localStorage.setItem("${TIME_KEY}",t==="night"?"dark":"light")}catch(e){}`;
