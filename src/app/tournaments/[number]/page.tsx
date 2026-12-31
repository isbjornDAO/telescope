"use client";

import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bracket, type BracketRound } from "@/components/world/bracket";
import { ErrorBlock, StatusBadge, fmtDate, fmtDateTime } from "@/components/world/primitives";
import { useWorldQuery, WorldApiError } from "@/hooks/use-world";

interface Entry {
  id: string;
  tournament: string;
  status: string;
  title: string;
  summary: string | null;
  blind?: boolean;
  isVictor?: boolean;
  eliminatedRound?: number | null;
  crew?: { name: string; slug: string } | null;
  faction?: { name: string } | null;
  region?: { name: string } | null;
  author?: string;
  feedback: number;
}

interface SeasonView {
  number: number;
  name: string;
  theme: string;
  researchQuestion: string;
  submissionsClose: string;
  endsAt: string;
  phase: string;
  week: number;
  weeks: number;
  poolAmount: number;
  panel: { name: string; handle: string | null; region: { name: string } | null }[];
  rounds: BracketRound[];
  entries: Entry[];
  alliances: { id: string; name: string; factions: { name: string; slug: string }[] }[];
  victor: Entry | null;
}

const PHASE: Record<string, string> = { upcoming: "Opens soon", voting: "Voting now", closed: "Finished", vested: "Finished" };

export default function SeasonPage() {
  const { number } = useParams();
  const { data, isLoading, error } = useWorldQuery<SeasonView>(["season", number], `/api/world/seasons/${number}`);
  // A season that never was is a page that is not here, not something to try again.
  if (error instanceof WorldApiError && [404, 422].includes(error.status)) notFound();
  const of = (track: string) => (data?.entries ?? []).filter((e) => e.tournament === track);
  const roundsOf = (track: string) => (data?.rounds ?? []).filter((r) => r.tournament === track);

  return (
    <div className="grid gap-6">
      <Link href="/tournaments" className="talk-back"><ArrowLeft aria-hidden /> All tournaments</Link>
      {isLoading && <i className="waiting" aria-label="Loading the season" />}
      {error && <ErrorBlock error={error} />}

      {data && (
        <>
          <section className="feature">
            <p>{data.name}. {data.phase === "building" ? `Week ${Math.max(0, data.week)} of ${data.weeks}` : PHASE[data.phase]}</p>
            <h1>{data.theme}</h1>
            <p className="feature-text">{data.researchQuestion}</p>
            <dl>
              {!!data.poolAmount && <div><dt>Prize</dt><dd>${data.poolAmount.toLocaleString("en-GB")}</dd></div>}
              <div><dt>Entries close</dt><dd>{fmtDate(data.submissionsClose)}</dd></div>
              <div><dt>Final</dt><dd>{fmtDate(data.endsAt)}</dd></div>
            </dl>
            {data.phase === "building" && <Link href={`/tournaments/${data.number}/enter`} className={buttonVariants()}>Enter</Link>}
          </section>

          {data.victor && (
            <section className="lines">
              <h2>The winner</h2>
              <ul>
                <li>
                  <Link href={`/entries/${data.victor.id}`}><b>{data.victor.title}</b></Link>
                  {data.victor.crew && <span>{data.victor.crew.name}</span>}
                </li>
              </ul>
            </section>
          )}

          <Tabs defaultValue="tools">
            <TabsList className="page-tabs h-auto justify-start bg-transparent p-0">
              <TabsTrigger value="tools">Tools</TabsTrigger>
              <TabsTrigger value="plans">Plans</TabsTrigger>
              <TabsTrigger value="papers">Papers</TabsTrigger>
            </TabsList>
            <TabsContent value="tools" className="grid gap-6">
              <p>The community votes, round by round. Every tool above the line goes through. Votes are secret.</p>
              <Bracket rounds={data.rounds} entries={of("GTM")} />
              <Entries entries={of("GTM")} empty="No tools yet. A team of any size can enter." />
            </TabsContent>
            <TabsContent value="plans" className="grid gap-6">
              <p>Plans for a community, no code needed. A named panel judges them, and says why.</p>
              {data.panel.length > 0 && (
                <p>
                  On the panel:{" "}
                  {data.panel.map((p, i) => (
                    <span key={p.name}>
                      {i > 0 && ", "}
                      {p.handle ? <Link href={`/profile/${p.handle}`} className="underline underline-offset-4">{p.name}</Link> : p.name}
                      {p.region && ` (${p.region.name})`}
                    </span>
                  ))}
                </p>
              )}
              <Rounds rounds={roundsOf("LOCAL_SYSTEMS")} />
              <Entries entries={of("LOCAL_SYSTEMS")} empty="No plans yet." />
            </TabsContent>
            <TabsContent value="papers" className="grid gap-6">
              <p>Reviewers see the paper, never who wrote it. Names are shown when the season ends.</p>
              <Rounds rounds={roundsOf("RESEARCH_PAPERS")} />
              <Entries entries={of("RESEARCH_PAPERS")} empty="No papers yet." />
            </TabsContent>
          </Tabs>

          {data.alliances.length > 0 && (
            <section className="lines">
              <h2>Teams working together</h2>
              <ul>
                {data.alliances.map((a) => (
                  <li key={a.id}><b>{a.name}</b><span>{a.factions.map((f) => f.name).join(" and ")}</span></li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

const ROUND: Record<string, string> = { PENDING: "Not open yet", OPEN: "Open now", CLOSED: "Closed" };

function Rounds({ rounds }: { rounds: BracketRound[] }) {
  if (!rounds.length) return null;
  return (
    <section className="lines">
      <ul>
        {rounds.map((r) => (
          <li key={r.id}>
            <b>{r.name}</b>
            <span>
              {ROUND[r.status] ?? r.status}, {fmtDateTime(r.opensAt)} to {fmtDateTime(r.closesAt)}
              {r.status === "CLOSED" && `, ${r.advancedIds.length} went through`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Entries({ entries, empty }: { entries: Entry[]; empty: string }) {
  if (!entries.length) return <p className="nothing">{empty}</p>;
  return (
    <ul className="shelf">
      {entries.map((e) => (
        <li key={e.id}>
          <h2><Link href={`/entries/${e.id}`}>{e.title}</Link></h2>
          {!e.blind && <p>{e.summary}</p>}
          <footer>
            <small>{e.blind ? "Name shown when the season ends" : [e.crew?.name, e.faction?.name, e.region?.name, e.author].filter(Boolean).join(", ")}</small>
            <StatusBadge status={e.status} />
          </footer>
        </li>
      ))}
    </ul>
  );
}
