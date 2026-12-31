"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, Heart } from "lucide-react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { IMPACT_ICONS } from "@/components/tournament/impact-guide";
import { amount, findImpact, moved, nowAt, type EntryView } from "@/lib/impact";
import { shortDate } from "@/lib/organisations";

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
  const Icon = IMPACT_ICONS[impact.id];
  const steps = [e.start, ...e.updates.map((u) => u.value)];
  const top = Math.max(...steps, 1);
  const proofs = [...e.updates.map((u) => ({ ...u, at: u.at.slice(0, 10) })).reverse(), { value: e.start, proof: e.proof, note: null, at: e.provenAt }];
  const by = moved(e);
  return (
    <article className="entry" style={{ "--tone": impact.tone } as CSSProperties} data-won={won || undefined}>
      <header>
        <Mark title={e.project.title} tone={lookOf(e.project.topic).tone} emoji={e.project.emoji} />
        <div>
          <h3><Link href={`/projects?project=${e.project.id}`}>{e.project.title}</Link></h3>
          <p>By <Link href={`/profile/${e.owner.address}`}>{e.owner.name}</Link></p>
        </div>
      </header>
      <p>{e.goal}</p>
      <div className="entry-number">
        <p>
          <b>{amount(nowAt(e))}</b>
          <span><Icon aria-hidden="true" /> {impact.unit}</span>
        </p>
        {e.updates.length > 0 && (
          <div>
            <div className="entry-steps" role="img" aria-label={`From ${amount(e.start)} to ${amount(nowAt(e))} ${impact.unit}`}>
              {steps.slice(-12).map((v, i) => <i key={i} style={{ height: `${Math.max(4, (v / top) * 100)}%` }} />)}
            </div>
            {by !== 0 && <small>{by > 0 ? "+" : ""}{amount(by)}</small>}
          </div>
        )}
      </div>
      <ul className="entry-proof">
        {proofs.slice(0, 3).map((u) => (
          <li key={u.at + u.proof}>
            <a href={u.proof} target="_blank" rel="noopener noreferrer nofollow">See the proof: {amount(u.value)} {impact.unit}, {shortDate(u.at)} <ArrowUpRight aria-hidden="true" /></a>
            {u.note && <span>{u.note}</span>}
          </li>
        ))}
      </ul>
      {votes !== undefined && <p className="entry-votes"><Heart aria-hidden="true" /> {votes === 1 ? "1 vote" : `${votes} votes`}{won && ", the favourite"}</p>}
      {onVote && (
        <button type="button" className="vote-button" aria-pressed={voted} onClick={onVote}>
          <Heart aria-hidden="true" /> {voted ? "Your favourite" : "Vote for this one"}
        </button>
      )}
      {e.check !== "in" && (
        <div className="entry-check">
          <p>{e.check === "waiting" ? "The proof is being checked. Nobody else sees this yet." : `More proof needed. ${e.checkNote ?? ""}`}</p>
          {onCheck && (
            <form onSubmit={(ev) => { ev.preventDefault(); onCheck("more", note.trim() || undefined); }}>
              <button type="button" className="sun-button" onClick={() => onCheck("in")}>The proof holds</button>
              <input value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={280} placeholder="What is missing?" aria-label="What is missing?" className="field" />
              <button type="submit" className="retro-btn retro-btn-gray">Ask for more</button>
            </form>
          )}
        </div>
      )}
      {(onUpdate || onWithdraw) && (
        <footer>
          {onUpdate && <button type="button" className="sun-button" onClick={onUpdate}>Update your number</button>}
          {onWithdraw && <button type="button" className="tool" onClick={() => (sure ? onWithdraw() : setSure(true))}>{sure ? "Tap again to leave" : "Leave"}</button>}
        </footer>
      )}
    </article>
  );
}
