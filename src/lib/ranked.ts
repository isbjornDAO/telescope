/**
 * Ranked choice. Everyone's first choice is counted; the option with the
 * fewest goes out and those votes move to the next choice, until one has
 * more than half.
 */
export interface RankedRound { counts: Record<string, number>; out?: string }

export function countRanked(ballots: string[][], options: string[]): { winner: string | null; rounds: RankedRound[] } {
  const valid = ballots.map((b) => Array.from(new Set(b)).filter((o) => options.includes(o))).filter((b) => b.length);
  let left = [...options];
  const rounds: RankedRound[] = [];
  if (!valid.length) return { winner: null, rounds };
  for (;;) {
    const counts = Object.fromEntries(left.map((o) => [o, 0]));
    let total = 0;
    for (const ballot of valid) {
      const top = ballot.find((o) => left.includes(o));
      if (top) {
        counts[top]++;
        total++;
      }
    }
    const [lead] = [...left].sort((a, b) => counts[b] - counts[a]);
    if (counts[lead] * 2 > total || left.length === 1) {
      rounds.push({ counts });
      return { winner: lead, rounds };
    }
    const fewest = Math.min(...left.map((o) => counts[o]));
    const last = left.filter((o) => counts[o] === fewest);
    // All level: nobody has won, and we say so rather than pick one.
    if (last.length === left.length) {
      rounds.push({ counts });
      return { winner: null, rounds };
    }
    // Options level at the bottom go out together, so list order never decides.
    left = left.filter((o) => !last.includes(o));
    rounds.push({ counts, out: last.join(",") });
  }
}
