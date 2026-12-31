import Fuse from "fuse.js";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { teamUpdates } from "@/lib/forum/about";
import { shortDate } from "@/lib/organisations";
import { STORIES } from "@/lib/stories";

export type Kind = "Topics" | "People" | "Organisations" | "Stories" | "Trips" | "News" | "Projects" | "Events" | "Boards" | "Pages";
export interface Found {
  kind: Kind;
  title: string;
  note: string;
  href: string;
}

const PAGES: [title: string, note: string, href: string][] = [
  ["Community", "Talk, answer, and meet the teams", "/community"],
  ["Stories", "Every story, on a map or a timeline", "/stories"],
  ["Official", "Organisations and what they publish", "/community/organisations"],
  ["Vote", "Choose what Telescope does next", "/community/vote"],
  ["Treasury", "Money in and money out", "/community/vote"],
  ["Projects", "What people are building", "/projects"],
  ["Research", "Open questions and papers", "/research"],
  ["Tournaments", "Seasons and entries", "/tournaments"],
  ["Calendar", "Live events", "/calendar"],
  ["Shop", "Spend the coins you earn", "/shop"],
];

/** Everything the page already knows, so typing answers at once. Topics, people, projects and events come from the server. */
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
    ...FORUM_BOARDS.map((b): Found => ({ kind: "Boards", title: b.title, note: b.description, href: `/community?board=${b.name}` })),
    ...PAGES.map(([title, note, href]): Found => ({ kind: "Pages", title, note, href })),
  ];
}

/** Forgives a typo, and puts a match in the title before one in the note. */
export function searchEntries(entries: Found[], query: string): Found[] {
  const q = query.trim();
  if (!q) return [];
  const fuse = new Fuse(entries, { keys: [{ name: "title", weight: 3 }, "note"], threshold: 0.32, ignoreLocation: true, minMatchCharLength: Math.min(2, q.length) });
  return fuse.search(q, { limit: 24 }).map((r) => r.item);
}
