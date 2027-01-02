import type { CSSProperties } from "react";
import { Droplets, Leaf, PawPrint, Recycle, Share2, Users, Wind, Zap, type LucideIcon } from "lucide-react";
import { amount, type Impact } from "@/lib/impact";

export const IMPACT_ICONS: Record<string, LucideIcon> = { carbon: Wind, energy: Zap, nature: Leaf, wildlife: PawPrint, water: Droplets, waste: Recycle, people: Users, data: Share2 };

/** One result: what kind, how much, and a line about it. */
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
