import Fuse from "fuse.js";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { teamUpdates } from "@/lib/forum/about";
import { worldDays } from "@/lib/happenings";
import { OPEN_PROJECTS } from "@/lib/open-projects";
import { shortDate } from "@/lib/organisations";
import { STORIES } from "@/lib/stories";

export type Kind = "Posts" | "People" | "Organisations" | "Stories" | "Trips" | "News" | "Projects" | "Events" | "Categories" | "Pages";
export interface Found {
  kind: Kind;
  title: string;
  note: string;
  href: string;
}

/** In the order of the tabs. The last three only come up when somebody types their name. */
const PAGES: [title: string, note: string, href: string][] = [
  ["Stories", "Verified news from the field", "/stories"],
  ["Community", "Talk with everyone", "/community"],
  ["Official", "Posts from organisations", "/community/organisations"],
  ["Projects", "What people are building", "/projects"],
  ["Tournaments", "Compete with a project", "/tournaments"],
  ["TV", "Real climate footage, always on", "/tv"],
  ["Events", "Live events, trips and world days", "/community?view=events"],
  ["Shop", "Iggy merch and collectables", "/shop"],
  ["Research", "Not open yet", "/research"],
  ["Vote", "Choose what Telescope does next", "/community/vote"],
  ["Treasury", "Money in and money out", "/community/vote"],
];

/** Where the box can take you before you type. */
export const GO_TO: Found[] = PAGES.slice(0, -3).map(([title, note, href]) => ({ kind: "Pages", title, note, href }));

/** Everything the page already knows, so typing answers at once. Posts, people, people's own projects and live events come from the server. */
export function siteEntries(today: string, publicTeams: string[]): Found[] {
  return [
    ...STORIES.filter((s) => publicTeams.includes(s.id)).map((s): Found => ({ kind: "Organisations", title: s.by, note: s.place, href: `/organisations/${s.id}` })),
    ...STORIES.map((s): Found => ({ kind: "Stories", title: s.head, note: `${s.cat}, ${s.place}`, href: `/stories/${s.id}` })),
    ...teamUpdates({ today, teams: publicTeams }).map((u): Found => ({
      kind: u.kind === "trip" ? "Trips" : "News",
      title: u.title,
      note: `${u.team.by}, ${shortDate(u.kind === "trip" ? u.key.slice(-10) : u.date)}`,
      href: `/community?about=${encodeURIComponent(u.key)}`,
    })),
    ...OPEN_PROJECTS.map((p): Found => ({ kind: "Projects", title: p.title, note: p.line, href: `/projects?project=${p.id}` })),
    ...worldDays(Number(today.slice(0, 4)))
      .filter((d) => d.starts >= today)
      .filter((d, i, coming) => coming.findIndex((other) => other.title === d.title) === i)
      .map((d): Found => ({ kind: "Events", title: d.title, note: shortDate(d.starts), href: "/calendar" })),
    ...FORUM_BOARDS.map((b): Found => ({ kind: "Categories", title: b.title, note: b.description, href: `/community?board=${b.name}` })),
    ...PAGES.map(([title, note, href]): Found => ({ kind: "Pages", title, note, href })),
  ];
}

/** Accents and punctuation do not count. */
const words = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().split(/[\s.,:;!?"“”()/@#&+–—-]+/).filter(Boolean);

/** How well something answers what was typed. 0 is its exact name; nothing at all is Infinity. */
export function closeness({ title, note }: Pick<Found, "title" | "note">, query: string): number {
  const asked = words(query);
  if (!asked.length) return Infinity;
  const [named, noted] = [words(title), words(note)];
  const [name, whole] = [named.join(" "), asked.join(" ")];
  if (name === whole) return 0;
  if (name.startsWith(whole)) return 1;
  const starts = (list: string[]) => (word: string) => list.some((w) => w.startsWith(word));
  if (asked.every(starts(named))) return 2;
  if (asked.every(starts([...named, ...noted]))) return 3;
  return Infinity;
}

const byCloseness = (query: string) => (a: Found, b: Found) => {
  const [x, y] = [closeness(a, query), closeness(b, query)];
  return x === y ? 0 : x - y;
};

/** The closest first. A misspelt name is only guessed at when nothing matches as typed. */
export function searchEntries(entries: Found[], query: string): Found[] {
  const exact = entries.filter((e) => closeness(e, query) < Infinity).sort(byCloseness(query));
  const q = query.trim();
  if (exact.length || q.length < 4) return exact;
  return new Fuse(entries, { keys: ["title"], threshold: 0.3, ignoreLocation: true, minMatchCharLength: 3 }).search(q, { limit: 12 }).map((r) => r.item);
}

/** Results in groups, the group with the closest answer first. */
export function grouped(found: Found[], query: string, most = 6): [Kind, Found[]][] {
  const groups = new Map<Kind, Found[]>();
  for (const f of [...found].sort(byCloseness(query))) groups.set(f.kind, [...(groups.get(f.kind) ?? []), f]);
  return Array.from(groups, ([kind, list]) => [kind, list.slice(0, most)]);
}
