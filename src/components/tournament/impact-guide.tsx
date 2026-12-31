import type { CSSProperties } from "react";
import { Droplets, Leaf, PawPrint, Recycle, Share2, Users, Wind, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { IMPACTS, POINTS, TOURNAMENT } from "@/lib/impact";

export const IMPACT_ICONS: Record<string, LucideIcon> = { carbon: Wind, energy: Zap, nature: Leaf, wildlife: PawPrint, water: Droplets, waste: Recycle, people: Users, data: Share2 };

/** What impact looks like: one number, what moves it, and what proves it. */
export function ImpactGuide() {
  return (
    <section className="guide" aria-labelledby="guide">
      <h2 id="guide">What counts as impact</h2>
      <p>Pick one. It becomes your number, and you make it move.</p>
      <ul>
        {IMPACTS.map((i) => {
          const Icon = IMPACT_ICONS[i.id];
          return (
            <li key={i.id} style={{ "--tone": i.tone } as CSSProperties}>
              <span><Icon aria-hidden="true" /> <b>{i.unit}</b></span>
              <h3>{i.name}</h3>
              <p>{i.counts}</p>
              <p><b>Proof</b> {i.proof}</p>
              <p><b>Say, for example</b> {i.example}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Judging() {
  return (
    <section className="judging" aria-labelledby="judging">
      <h2 id="judging">Results win, not ideas</h2>
      <ol>
        {POINTS.map((p) => (
          <li key={p.name} style={{ "--share": p.points } as CSSProperties}>
            <b>{p.points}</b>
            <h3>{p.name}</h3>
            <p>{p.line}</p>
          </li>
        ))}
      </ol>
      {!TOURNAMENT.rulesSettled && (
        <p className="fine">
          These points are a first proposal. <Link href="/community">Say what you would change</Link>
        </p>
      )}
    </section>
  );
}
