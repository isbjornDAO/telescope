"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorldQuery, useWorldMutation, worldFetch } from "@/hooks/use-world";
import { ErrorBlock, fmtDateTime } from "@/components/world/primitives";
import { WorldGate } from "@/components/world/world-gate";

interface RoundView {
  id: string;
  season: { number: number; name: string };
  tournament: string;
  index: number;
  name: string;
  threshold: number;
  opensAt: string;
  closesAt: string;
  status: string;
  ballotCount: number;
  totalWeight: number | null;
  tallyHash: string | null;
  entries: {
    id: string;
    title: string;
    summary: string;
    url: string | null;
    crew: { name: string; slug: string } | null;
    faction: { name: string; slug: string } | null;
    status: string;
    weight: number | null;
    share: number | null;
    advanced: boolean;
  }[];
  viewer: { canVote: boolean; weight: number; voted: boolean; reason: string | null };
}

export default function RoundPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useWorldQuery<RoundView>(["round", id], `/api/world/rounds/${id}`);
  const { data: tally } = useWorldQuery<{ verifies: boolean; tallyHash: string | null }>(["tally", id], data?.status === "CLOSED" ? `/api/world/rounds/${id}/tally` : null);

  if (isLoading) return <i className="waiting" aria-label="Loading the round" />;
  if (error || !data) return <ErrorBlock error={error} />;
  const closed = data.status === "CLOSED";

  return (
    <div className="grid gap-6">
      <Link href={`/tournaments/${data.season.number}`} className="talk-back"><ArrowLeft aria-hidden /> {data.season.name}</Link>
      <section className="feature">
        <p>{closed ? "Closed" : data.status === "OPEN" ? `Open until ${fmtDateTime(data.closesAt)}` : `Opens ${fmtDateTime(data.opensAt)}`}</p>
        <h1>{data.name}</h1>
        <dl>
          <div><dt>Goes through with</dt><dd>{Math.round(data.threshold * 100)}%</dd></div>
          <div><dt>Voted</dt><dd>{data.ballotCount}</dd></div>
        </dl>
      </section>

      {data.tournament === "GTM" && data.status === "OPEN" && (
        <WorldGate message="Sign in to vote.">
          {data.viewer.canVote ? <Ballot round={data} /> : <p className="nothing">{data.viewer.reason ?? "You cannot vote in this round."}</p>}
        </WorldGate>
      )}

      <section className="lines">
        <h2>In this round</h2>
        {data.entries.length === 0 && <p>Nothing here yet.</p>}
        <ul>
          {data.entries.map((e) => (
            <li key={e.id} className="contender" style={{ ["--share" as string]: `${Math.min(100, (e.share ?? 0) * 100)}%` }}>
              <Link href={`/entries/${e.id}`}><b>{e.title}</b></Link>
              <span>{e.summary}</span>
              <span>
                {[e.crew?.name, e.faction?.name].filter(Boolean).join(", ")}
                {e.share !== null && <b> {Math.round(e.share * 100)}%{closed && (e.advanced ? ", through" : ", out")}</b>}
              </span>
            </li>
          ))}
        </ul>
        {closed && data.tallyHash && (
          <p className="fine">
            The count is sealed{tally ? (tally.verifies ? " and it checks out" : ", but it does not match. Tell us") : ""}. Seal: {data.tallyHash.slice(0, 16)}
          </p>
        )}
      </section>
    </div>
  );
}

const MOST = 3;

function Ballot({ round }: { round: RoundView }) {
  const [given, setGiven] = useState<Record<string, number>>({});
  const chosen = Object.entries(given).filter(([, v]) => v > 0);
  const total = chosen.reduce((sum, [, v]) => sum + v, 0);
  const cast = useWorldMutation(async () =>
    worldFetch(`/api/world/rounds/${round.id}/ballot`, { method: "POST", body: { allocations: chosen.map(([entryId, share]) => ({ entryId, share })) } })
  );
  return (
    <section className="form">
      <h2 className="form-wide">Your vote</h2>
      <p className="form-wide">
        Share it between up to {MOST}. Nobody sees how you voted, and you can change it until the round closes.
        {round.viewer.voted && " You have voted. This replaces it."}
      </p>
      {round.entries.map((e) => {
        const mine = given[e.id] ?? 0;
        return (
          <label key={e.id} className="form-wide share">
            <b>{e.title}</b>
            <span>{total ? Math.round((mine / total) * 100) : 0}%</span>
            <input type="range" min={0} max={10} value={mine} disabled={!mine && chosen.length >= MOST} onChange={(ev) => setGiven({ ...given, [e.id]: Number(ev.target.value) })} />
          </label>
        );
      })}
      {cast.error && <p role="alert" className="said-error form-wide">{(cast.error as Error).message}</p>}
      {cast.isSuccess && <p role="status" className="form-wide"><b>Your vote is in.</b></p>}
      <Button type="button"  onClick={() => cast.mutate(undefined)} disabled={cast.isPending || !chosen.length}>{cast.isPending ? "Sending…" : "Vote"}</Button>
    </section>
  );
}
