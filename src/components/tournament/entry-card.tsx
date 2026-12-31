"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { IMPACT_ICONS } from "@/components/tournament/impact-guide";
import { amount, findImpact, moved, nowAt, type EntryView } from "@/lib/impact";
import { shortDate } from "@/lib/organisations";

/** One project in the tournament: how far its number moved, drawn step by step, with every proof one tap away. */
export function EntryCard({ entry: e, onUpdate, onWithdraw }: { entry: EntryView; onUpdate?: () => void; onWithdraw?: () => void }) {
  const [sure, setSure] = useState(false);
  const impact = findImpact(e.impact);
  if (!impact) return null;
  const Icon = IMPACT_ICONS[impact.id];
  const steps = [e.start, ...e.updates.map((u) => u.value)];
  const top = Math.max(...steps, 1);
  const by = moved(e);
  return (
    <article className="entry" style={{ "--tone": impact.tone } as CSSProperties}>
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
          <b>{e.updates.length ? `${by > 0 ? "+" : ""}${amount(by)}` : amount(e.start)}</b>
          <span><Icon aria-hidden="true" /> {impact.unit}{e.updates.length ? "" : " at the start"}</span>
        </p>
        {e.updates.length > 0 && (
          <div className="entry-steps" role="img" aria-label={`From ${amount(e.start)} to ${amount(nowAt(e))} ${impact.unit}`}>
            {steps.slice(-12).map((v, i) => <i key={i} style={{ height: `${Math.max(4, (v / top) * 100)}%` }} />)}
          </div>
        )}
      </div>
      {e.updates.length > 0 && (
        <details>
          <summary>{e.updates.length === 1 ? "1 proof" : `${e.updates.length} proofs`}</summary>
          <ul>
            {[...e.updates].reverse().map((u) => (
              <li key={u.at}>
                <a href={u.proof} target="_blank" rel="noopener noreferrer nofollow">{amount(u.value)} {impact.unit}, {shortDate(u.at.slice(0, 10))} <ArrowUpRight aria-hidden="true" /></a>
                {u.note && <span>{u.note}</span>}
              </li>
            ))}
          </ul>
        </details>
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
