import data from "./treasury.json";

/**
 * Money in is positive, money out is negative, in US dollars. Add a line for every one, with its receipt.
 * Money that goes to a project names it with `project`, its id on the Projects page, and the project then shows what it got.
 */
export interface LedgerLine { date: string; what: string; usd: number; receipt: string; project?: string }
export const LEDGER = data as LedgerLine[];

export function totals(lines: LedgerLine[]) {
  const sum = (keep: (n: number) => boolean) => lines.reduce((s, l) => (keep(l.usd) ? s + l.usd : s), 0);
  const [came, went] = [sum((n) => n > 0), -sum((n) => n < 0) || 0];
  return { came, went, left: came - went };
}
