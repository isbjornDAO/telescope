import Fuse from "fuse.js";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { shortDate, upcomingVisits } from "@/lib/organisations";
import { STORIES } from "@/lib/stories";

export type Kind = "Topics" | "People" | "Organisations" | "Stories" | "Trips" | "Projects" | "Events" | "Boards" | "Pages";
export interface Found {
  kind: Kind;
  title: string;
  note: string;
  href: string;
}

const PAGES: [title: string, note: string, href: string][] = [
  ["Community", "Talk, answer, and meet the teams", "/community"],
  ["Stories", "Every story, on a map or a timeline", "/stories"],
  ["Organisations", "The teams behind the stories", "/community/organisations"],
  ["Vote", "Choose what Telescope does next", "/community/vote"],
  ["Treasury", "Money in and money out", "/community/vote"],
  ["Projects", "What people are building", "/projects"],
  ["Research", "Open questions and papers", "/research"],
  ["Tournaments", "Seasons and entries", "/tournaments"],
  ["Calendar", "Live events", "/calendar"],
  ["Shop", "Spend the coins you earn", "/shop"],
];

/** Everything the page already knows, so typing answers at once. Topics, people, projects and events come from the server. */
export function siteEntries(today: string): Found[] {
  return [
    ...STORIES.map((s): Found => ({ kind: "Organisations", title: s.by, note: s.place, href: `/organisations/${s.id}` })),
    ...STORIES.map((s): Found => ({ kind: "Stories", title: s.head, note: `${s.cat}, ${s.place}`, href: `/stories/${s.id}` })),
    ...upcomingVisits(today).map((v): Found => ({ kind: "Trips", title: v.title, note: `${v.story.by}, ${shortDate(v.from)}`, href: `/organisations/${v.story.id}` })),
    ...FORUM_BOARDS.map((b): Found => ({ kind: "Boards", title: b.title, note: b.description, href: `/forum/${b.name}` })),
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
