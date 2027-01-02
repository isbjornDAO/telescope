import type { TeamTalk } from "@/lib/forum/busy";
import { ARTICLES, riseOf, type Reads } from "@/lib/reads";
import { newestFirst, type Story } from "@/lib/stories";

const count = (n: number, one: string) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : `${one}s`}`;

/** Why a story stands where it stands: people talk about it here, or more people read up on it elsewhere. */
export interface Why { kind: "talk" | "reads"; says: string }
export interface Trending { story: Story; why?: Why }

/**
 * Every story, the liveliest first. What people said here in the last two weeks leads. After that, what the world is
 * reading about: how much the Wikipedia article on a story's subject rose this week. The rest follows, newest first.
 * Each line says which it is, and nothing is counted that did not happen.
 */
export function trendingStories(stories: Story[], talk: Record<string, TeamTalk> = {}, reads: Record<string, Reads> = {}): Trending[] {
  const heat = (id: string) => (talk[id]?.said ?? 0) * 2 + (talk[id]?.reacted ?? 0);
  const rise = (id: string) => (reads[id] ? riseOf(reads[id]) : -Infinity);
  return [...stories]
    .sort((a, b) => heat(b.id) - heat(a.id) || (rise(a.id) === rise(b.id) ? 0 : rise(b.id) - rise(a.id)) || newestFirst(a, b))
    .map((story) => ({ story, why: whyOf(story.id, talk[story.id], reads[story.id]) }));
}

function whyOf(id: string, talk?: TeamTalk, reads?: Reads): Why | undefined {
  if (talk?.said) return { kind: "talk", says: `${count(talk.said, "comment")} lately` };
  if (talk?.reacted) return { kind: "talk", says: `${count(talk.reacted, "reaction")} lately` };
  if (!reads) return undefined;
  const percent = Math.round((reads.week / reads.before - 1) * 100);
  return { kind: "reads", says: percent > 0 ? `“${ARTICLES[id]}” up ${percent}% on Wikipedia` : `${count(reads.week, "read")} of “${ARTICLES[id]}” this week` };
}
