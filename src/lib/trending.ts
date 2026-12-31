import type { TeamTalk } from "@/lib/forum/busy";
import { shortDate, teamOf } from "@/lib/organisations";
import type { Story } from "@/lib/stories";

const DAY = 86_400_000;
const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export interface Trending { story: Story; why: string }

/** What people talk about comes first, then whoever has the freshest news. Each one says why it is here. News waits until its team is public here. */
export function trendingStories(stories: Story[], talk: Record<string, TeamTalk> = {}, publicTeams: string[] = [], now = Date.now()): Trending[] {
  return stories
    .flatMap((story) => {
      const { said = 0, reacted = 0 } = talk[story.id] ?? {};
      const [news] = (publicTeams.includes(story.id) && teamOf(story.id).news) || [];
      const days = news ? Math.max(0, now - Date.parse(news.date.length === 7 ? `${news.date}-01` : news.date)) / DAY : Infinity;
      const score = said * 2 + reacted + 1 / (1 + days / 7);
      const why = said ? `${count(said, "comment")} lately` : reacted ? `${count(reacted, "reaction")} lately` : news && `News on ${shortDate(news.date)}`;
      return why ? [{ story, why, score }] : [];
    })
    .sort((a, b) => b.score - a.score)
    .map(({ story, why }) => ({ story, why }));
}
