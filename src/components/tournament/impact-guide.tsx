import type { CSSProperties } from "react";
import { BadgeCheck, Droplets, Heart, Leaf, PawPrint, Recycle, Share2, TrendingUp, Users, Wind, Zap, type LucideIcon } from "lucide-react";
import { IMPACTS, TOURNAMENT } from "@/lib/impact";

export const IMPACT_ICONS: Record<string, LucideIcon> = { carbon: Wind, energy: Zap, nature: Leaf, wildlife: PawPrint, water: Droplets, waste: Recycle, people: Users, data: Share2 };

/** What impact looks like: one number, what moves it, and what proves it. */
export function ImpactGuide() {
  return (
    <section className="guide" aria-labelledby="guide">
      <h2 id="guide">What counts as a result</h2>
      <ul>
        {IMPACTS.map((i) => {
          const Icon = IMPACT_ICONS[i.id];
          return (
            <li key={i.id} style={{ "--tone": i.tone } as CSSProperties}>
              <span><Icon aria-hidden="true" /></span>
              <h3>{i.name}</h3>
              <p>{i.example}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const STEPS = [
  { Icon: BadgeCheck, name: "Prove it", line: "Show a result you already have." },
  { Icon: TrendingUp, name: "Grow it", line: `Move your number for ${TOURNAMENT.weeks} weeks.` },
  { Icon: Heart, name: "Win votes", line: "People pick their favourite." },
];

export function HowItWorks() {
  return (
    <section className="steps-three" aria-label="How it works">
      <ol>
        {STEPS.map(({ Icon, name, line }) => (
          <li key={name}>
            <Icon aria-hidden="true" />
            <h2>{name}</h2>
            <p>{line}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
