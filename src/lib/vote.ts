import { countRanked } from "./ranked";

export interface VoteOption { id: string; title: string; by: string; /** Where it is talked about: a key from lib/forum/about.ts. */ about: string }
export interface Question { id: string; ask: string; closes: string; options: VoteOption[] }

/** The question that is open now. Swap it for the next one here. */
export const QUESTION: Question = {
  id: "next-story-1",
  ask: "Which story should we write next?",
  closes: "2027-01-31T00:00:00Z",
  options: [
    { id: "panama", title: "How data is changing fishing in Panama", by: "Global Fishing Watch", about: "news:fishing:a-new-course-for-panama-how-data-is-transforming-fisheries-management" },
    { id: "steel", title: "A century-old Canadian steel mill goes electric", by: "Climate TRACE", about: "news:trace:green-steel-in-the-great-white-north-after-a-century-canada-s-algoma-steel-bets-on-eaf" },
    { id: "copper", title: "Cleaning up the air around Zambia's copper mines", by: "Climate TRACE", about: "news:trace:cleaning-up-the-copperbelt-tracking-and-reducing-emissions-and-air-pollution-from-zambia-s-mining-sector" },
  ],
};

/** With fewer votes than this, a result could show how one person voted. */
export const MIN_VOTES = 5;

export interface Result { votes: number; open: boolean; firstChoices: Record<string, number> | null; winner: string | null }

export function resultOf(question: Question, ballots: string[][], now: Date): Result {
  const open = now < new Date(question.closes);
  const votes = ballots.length;
  // While the vote is open only the number of votes is shown: watching counts move would reveal who chose what.
  if (open || votes < MIN_VOTES) return { votes, open, firstChoices: null, winner: null };
  const { winner, rounds } = countRanked(ballots, question.options.map((o) => o.id));
  return { votes, open, firstChoices: rounds[0]?.counts ?? null, winner };
}
