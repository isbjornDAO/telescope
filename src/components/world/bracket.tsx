"use client";

import Link from "next/link";
import { fmtDate } from "@/components/world/primitives";

export interface BracketRound {
  id: string;
  tournament: string;
  index: number;
  name: string;
  threshold: number;
  opensAt: string;
  closesAt: string;
  status: "PENDING" | "OPEN" | "CLOSED" | string;
  ballotCount: number;
  totalWeight: number | null;
  tally: Record<string, number> | null;
  advancedIds: string[];
}

export interface BracketEntry {
  id: string;
  title: string;
  status: string;
  eliminatedRound?: number | null;
  isVictor?: boolean;
  crew?: { name: string; slug: string } | null;
}

/** Everyone above the line goes through, so a round can hold any number of tools. */
export function Bracket({ rounds, entries }: { rounds: BracketRound[]; entries: BracketEntry[] }) {
  const gtm = rounds.filter((r) => r.tournament === "GTM").sort((a, b) => a.index - b.index);
  const alive = (round: BracketRound) =>
    entries.filter((e) => {
      if (["WITHDRAWN", "DRAFT", "SUBMITTED"].includes(e.status)) return false;
      if (round.index === 0) return true;
      const before = gtm.find((r) => r.index === round.index - 1);
      return before?.status === "CLOSED" && before.advancedIds.includes(e.id);
    });
  if (!gtm.length) return null;

  return (
    <ol className="bracket" tabIndex={0} aria-label="Rounds">
      {gtm.map((round) => {
        const list = alive(round);
        const closed = round.status === "CLOSED";
        return (
          <li key={round.id} data-status={round.status}>
            <Link href={`/rounds/${round.id}`}>
              <b>{round.name}</b>
              <small>{round.status === "OPEN" ? `Voting now, ${round.ballotCount} so far` : closed ? `${round.ballotCount} voted` : `Opens ${fmtDate(round.opensAt)}`}</small>
              <small>{round.index === gtm.length - 1 ? "Over half wins" : `${Math.round(round.threshold * 100)}% goes through`}</small>
            </Link>
            {list.map((e) => {
              const share = closed && round.totalWeight ? (round.tally?.[e.id] ?? 0) / round.totalWeight : 0;
              return (
                <Link key={e.id} href={`/entries/${e.id}`} className="contender" data-out={(closed && !round.advancedIds.includes(e.id)) || undefined} style={{ ["--share" as string]: `${Math.min(100, share * 100)}%` }}>
                  <b>{e.title}</b>
                  <small>
                    {e.crew?.name}
                    {closed && <span>{Math.round(share * 100)}%</span>}
                  </small>
                </Link>
              );
            })}
          </li>
        );
      })}
    </ol>
  );
}
