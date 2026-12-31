import type { CSSProperties } from "react";
import { BadgeCheck, Droplets, Heart, Leaf, PawPrint, Recycle, Share2, TrendingUp, Users, Wind, Zap, type LucideIcon } from "lucide-react";
import { amount, IMPACTS, TOURNAMENT, type Impact } from "@/lib/impact";

export const IMPACT_ICONS: Record<string, LucideIcon> = { carbon: Wind, energy: Zap, nature: Leaf, wildlife: PawPrint, water: Droplets, waste: Recycle, people: Users, data: Share2 };

const STEPS = [
  { Icon: BadgeCheck, name: "Prove it", line: "Show a result you already have." },
  { Icon: TrendingUp, name: "Grow it", line: `Move your number for ${TOURNAMENT.weeks} weeks.` },
  { Icon: Heart, name: "Win votes", line: "People pick their favourite." },
];

export function HowItWorks() {
  return (
    <section className="how">
      <h2 className="sr-only">How it works</h2>
      <ol>
        {STEPS.map(({ Icon, name, line }) => (
          <li key={name}>
            <Icon aria-hidden="true" />
            <div>
              <h3>{name}</h3>
              <p>{line}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** One result: what kind, how much, and a line about it. The guide and the entries both use this one. */
export function Result({ impact, number, unit = impact.unit, line, level: Name }: { impact: Impact; number: number; unit?: string; line: string; level: "h3" | "h4" }) {
  const Icon = IMPACT_ICONS[impact.id];
  return (
    <div className="result" style={{ "--tone": impact.tone } as CSSProperties}>
      <Name><Icon aria-hidden="true" /> {impact.name}</Name>
      <p><b>{amount(number)}</b> {unit}</p>
      <small>{line}</small>
    </div>
  );
}

/** What a result looks like: one number somebody can check. These are made up, and it says so. */
export function ImpactGuide() {
  return (
    <section className="guide" aria-labelledby="guide">
      <header>
        <h2 id="guide">What counts</h2>
        <span className="mark">Made-up examples</span>
      </header>
      <ul>
        {IMPACTS.map((i) => <li key={i.id}><Result impact={i} {...i.example} level="h3" /></li>)}
      </ul>
    </section>
  );
}
