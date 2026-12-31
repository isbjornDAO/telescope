"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { Result } from "@/components/tournament/impact-guide";
import { amount, dayOf, findImpact, moved, nowAt, type EntryView } from "@/lib/impact";

interface Props {
  entry: EntryView;
  /** Missing on your own project, and once voting has closed. */
  onVote?: () => void;
  voted?: boolean;
  /** How many voted for it. Only known at the end. */
  votes?: number;
  won?: boolean;
  onUpdate?: () => void;
  onWithdraw?: () => void;
  /** Admins, while the proof waits. */
  onCheck?: (check: "in" | "more", note?: string) => void;
}

/** One project in the tournament: what it did, the proof one tap away, and your vote. */
export function EntryCard({ entry: e, onVote, voted, votes, won, onUpdate, onWithdraw, onCheck }: Props) {
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState("");
  const impact = findImpact(e.impact);
  if (!impact) return null;
  const steps = [e.start, ...e.updates.map((u) => u.value)];
  const top = Math.max(...steps, 1);
  const proofs = [...[...e.updates].reverse(), { value: e.start, proof: e.proof, note: null, at: e.provenAt }];
  const by = moved(e);
  return (
    <article id={`entry-${e.id}`} className="entry" style={{ "--tone": impact.tone } as CSSProperties} data-won={won || undefined}>
      <header>
        <Mark title={e.project.title} tone={lookOf(e.project.topic).tone} emoji={e.project.emoji} />
        <div>
          <h3><Link href={`/projects?project=${e.project.id}`}>{e.project.title}</Link></h3>
          <p>By <Link href={`/profile/${e.owner.address}`}>{e.owner.name}</Link></p>
        </div>
      </header>
      <p>{e.goal}</p>
      <div className="entry-number">
        <Result impact={impact} number={nowAt(e)} line={by === 0 ? "So far" : `${by > 0 ? "Up" : "Down"} ${amount(Math.abs(by))} since the start`} level="h4" />
        {e.updates.length > 0 && (
          <span role="img" aria-label={`From ${amount(e.start)} to ${amount(nowAt(e))} ${impact.unit}`}>
            {steps.slice(-9).map((v, i) => <i key={i} style={{ height: `${Math.max(6, (v / top) * 100)}%` }} />)}
          </span>
        )}
      </div>
      <p className="entry-proof">
        Proof
        {proofs.slice(0, 3).map((u) => (
          <a key={u.at + u.proof} href={u.proof} title={u.note ?? undefined} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Proof from ${dayOf(u.at)}: ${amount(u.value)} ${impact.unit}`}>{dayOf(u.at)} <ArrowUpRight aria-hidden="true" /></a>
        ))}
      </p>
      {votes !== undefined && <p className="entry-votes"><Heart aria-hidden="true" /> {votes === 1 ? "1 vote" : `${votes} votes`}{won && <span className="mark" data-status="WINNER">The favourite</span>}</p>}
      {onVote && <Button type="button" variant="plain" aria-pressed={voted} onClick={onVote}><Heart aria-hidden="true" /> {voted ? "Your favourite" : "Vote"}</Button>}
      {e.check !== "in" && (
        <div className="entry-check">
          <p>{e.check === "waiting" ? "The proof is being checked. Nobody else sees this yet." : `More proof needed. ${e.checkNote ?? ""}`}</p>
          {onCheck && (
            <form onSubmit={(ev) => { ev.preventDefault(); onCheck("more", note.trim() || undefined); }}>
              <Button type="button" onClick={() => onCheck("in")}>The proof holds</Button>
              <input value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={280} placeholder="What is missing?" aria-label="What is missing?" className="field" />
              <Button type="submit" variant="plain">Ask for more</Button>
            </form>
          )}
        </div>
      )}
      {(onUpdate || onWithdraw) && (
        <footer>
          {onUpdate && <Button type="button" onClick={onUpdate}>Update your number</Button>}
          {onWithdraw && <Button type="button" variant="quiet" onClick={() => (sure ? onWithdraw() : setSure(true))}>{sure ? "Tap again to leave" : "Leave"}</Button>}
        </footer>
      )}
    </article>
  );
}
