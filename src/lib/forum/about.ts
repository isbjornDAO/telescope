import { CHECKED, teamOf } from "@/lib/organisations";
import { findStory, newestFirst, STORIES, storyBoard, storyMonth, type Story } from "@/lib/stories";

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
  /** The person who wrote it, when it was one person. */
  by?: string;
}

/** A post an admin linked in from X, a team's blog and so on. It lives in the database, not in the source files. */
export interface Linked { title: string; url: string; date: string; by: string | null }

const lastPart = (url: string) => new URL(url).pathname.split("/").filter(Boolean).pop() ?? "page";

function subjectsOf(team: Story): Subject[] {
  const { news = [], visit } = teamOf(team.id);
  const base = { team, board: storyBoard(team), photo: team.id };
  return [
    { ...base, key: `org:${team.id}`, kind: "org", title: team.by, date: CHECKED, url: team.site ?? "" },
    { ...base, key: `story:${team.id}`, kind: "story", title: team.head, line: team.dek, date: storyMonth(team), url: team.url ?? team.site ?? "" },
    ...news.map((n): Subject => ({ ...base, key: `news:${team.id}:${lastPart(n.url)}`, kind: "news", title: n.title, date: n.date, url: n.url })),
    ...(visit
      ? [{ ...base, key: `trip:${team.id}:${visit.from}`, kind: "trip" as const, title: visit.title, line: visit.what, date: CHECKED, url: visit.url, photo: visit.photo ?? team.id }]
      : []),
  ];
}

const SUBJECTS = new Map(STORIES.flatMap(subjectsOf).map((s) => [s.key, s]));

export const findSubject = (key: unknown): Subject | undefined => (typeof key === "string" ? SUBJECTS.get(key) : undefined);

const LINKED = /^news:([\w-]+):([0-9a-f]{24})$/i;
export const linkedKey = (team: string, id: string) => `news:${team}:${id}`;
export const linkedId = (key: unknown) => (typeof key === "string" ? LINKED.exec(key)?.[2] ?? null : null);

/** The same shape for a linked post, so everything that shows news shows it too. */
export function linkedSubject(key: string, linked: Linked): Subject | undefined {
  const team = findStory(LINKED.exec(key)?.[1] ?? "");
  return team && { key, kind: "news", team, title: linked.title, date: linked.date, url: linked.url, board: storyBoard(team), photo: team.id, by: linked.by ?? undefined };
}

/** What one item in the stream is about. */
export const subjectOfItem = (item: { type: "thread"; about: string | null; linked: Linked | null } | { type: "update"; key: string; linked: Linked | null }) => {
  const key = item.type === "thread" ? item.about : item.key;
  return findSubject(key) ?? (key && item.linked ? linkedSubject(key, item.linked) : undefined);
};

/** Database filter for every thread about these teams, including news that has since left the source files. */
export const aboutTeams = (teams: string[]) => ({
  OR: teams.flatMap((team) => [{ about: { in: [`org:${team}`, `story:${team}`] } }, { about: { startsWith: `news:${team}:` } }, { about: { startsWith: `trip:${team}:` } }]),
});

/** Database filter for conversations under something a team published, and the same check on one key. */
const startingWith = (kinds: string[]) => ({ OR: kinds.map((kind) => ({ about: { startsWith: kind } })) });
export const ABOUT_NEWS = startingWith(["news:", "trip:", "story:"]);
/** The same without stories, which Telescope writes itself. */
export const ORG_NEWS = startingWith(["news:", "trip:"]);
export const isUnderNews = (about: string | null) => /^(news|trip|story):/.test(about ?? "");
/** The headline, or what whoever started it called it. That second one goes when their post goes. */
export const titleOf = (thread: { subject: string | null; about: string | null }, first?: { removed?: string | null } | null) =>
  first?.removed && !isUnderNews(thread.about) ? null : thread.subject?.trim() || null;

/** One thread per subject, except a team: people can start as many as they like with a team. */
export const isShared = (subject: Subject) => subject.kind !== "org";

/** A month on its own sorts from its first day. */
export const subjectTime = (s: Subject) => Date.parse(s.date.length === 7 ? `${s.date}-01` : s.date);

/** What Telescope wrote about each team, newest first. */
export const storySubjects = ({ board, teams }: { board?: string | null; teams?: string[] | null }): Subject[] =>
  [...STORIES].sort(newestFirst).flatMap((s) => ((!board || storyBoard(s) === board) && (!teams || teams.includes(s.id)) ? findSubject(`story:${s.id}`) ?? [] : []));

/** News and coming trips, newest first: what the stream shows before anybody has said a word about it. */
export function teamUpdates({ board, teams, today }: { board?: string | null; teams?: string[] | null; today: string }): Subject[] {
  return Array.from(SUBJECTS.values())
    .filter((s) => s.kind === "news" || (s.kind === "trip" && s.key.slice(-10) > today))
    .filter((s) => (!board || s.board === board) && (!teams || teams.includes(s.team.id)))
    .sort((a, b) => subjectTime(b) - subjectTime(a) || a.key.localeCompare(b.key));
}
