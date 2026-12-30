import { CHECKED, teamOf } from "@/lib/organisations";
import { STORIES, storyBoard, type Story } from "@/lib/stories";

/**
 * What a conversation is about, when it is about something a team did.
 *
 * The key is stored on the thread (`Thread.about`) and nothing else is copied,
 * so the title, link and picture always come from the checked source files.
 *   org:ember               talking to or about a team
 *   story:ember             the team's story in the magazine
 *   news:ember:<link end>   something the team published
 *   trip:rfcx:2027-01-31    a trip the team runs
 */
export type SubjectKind = "org" | "story" | "news" | "trip";

export interface Subject {
  key: string;
  kind: SubjectKind;
  team: Story;
  title: string;
  /** When it came out. News can be "2026-12" when the team gives no day. */
  date: string;
  /** The team's own page for it. Empty when they have none. */
  url: string;
  board: string;
  line?: string;
  /** Name of a photo in public/sat. */
  photo: string;
}

const lastPart = (url: string) => new URL(url).pathname.split("/").filter(Boolean).pop() ?? "page";

function subjectsOf(team: Story): Subject[] {
  const { news = [], visit } = teamOf(team.id);
  const base = { team, board: storyBoard(team), photo: team.id };
  return [
    { ...base, key: `org:${team.id}`, kind: "org", title: team.by, date: CHECKED, url: team.site ?? "" },
    { ...base, key: `story:${team.id}`, kind: "story", title: team.head, line: team.dek, date: CHECKED, url: team.url ?? team.site ?? "" },
    ...news.map((n): Subject => ({ ...base, key: `news:${team.id}:${lastPart(n.url)}`, kind: "news", title: n.title, date: n.date, url: n.url })),
    ...(visit
      ? [{ ...base, key: `trip:${team.id}:${visit.from}`, kind: "trip" as const, title: visit.title, line: visit.what, date: CHECKED, url: visit.url, photo: visit.photo ?? team.id }]
      : []),
  ];
}

const SUBJECTS = new Map(STORIES.flatMap(subjectsOf).map((s) => [s.key, s]));

export const findSubject = (key: unknown): Subject | undefined => (typeof key === "string" ? SUBJECTS.get(key) : undefined);

/** Database filter for every thread about a team, including news that has since left the source files. */
export const aboutTeam = (team: string) => ({
  OR: [{ about: { in: [`org:${team}`, `story:${team}`] } }, { about: { startsWith: `news:${team}:` } }, { about: { startsWith: `trip:${team}:` } }],
});

/** One thread per subject, except a team: people can start as many as they like with a team. */
export const isShared = (subject: Subject) => subject.kind !== "org";

/** A month on its own sorts from its first day. */
export const subjectTime = (s: Subject) => Date.parse(s.date.length === 7 ? `${s.date}-01` : s.date);

/** News and coming trips, newest first: what the stream shows before anybody has said a word about it. */
export function teamUpdates({ board, team, today }: { board?: string | null; team?: string | null; today: string }): Subject[] {
  return Array.from(SUBJECTS.values())
    .filter((s) => s.kind === "news" || (s.kind === "trip" && s.key.slice(-10) > today))
    .filter((s) => (!board || s.board === board) && (!team || s.team.id === team))
    .sort((a, b) => subjectTime(b) - subjectTime(a) || a.key.localeCompare(b.key));
}
