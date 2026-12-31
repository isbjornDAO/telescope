"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { campsOf, type EntryView, type Tournament } from "@/lib/impact";

/** Where the path is after this share of the climb, as a share of the picture. It winds as it goes up. */
const at = (t: number) => ({ x: 0.08 + 0.7 * t, y: 0.84 - 0.5 * t ** 1.25 + 0.025 * Math.sin(t * Math.PI * 5) });
const FACES = 14;
const W = 1200;
const H = 520;
const spot = (x: number, y: number) => `${(x * W).toFixed(1)} ${(y * H).toFixed(1)}`;
const TRAIL = Array.from({ length: 81 }, (_, i) => at(i / 80)).map(({ x, y }, i) => `${i ? "L" : "M"}${spot(x, y)}`).join("");
/** The mountain is drawn from the path, so the path always runs over snow. */
const ROUGH = [0, 0.02, -0.012, 0.022, -0.008, 0.024, -0.006, 0.016, 0];
const RIDGE = `M0 ${(0.8 * H).toFixed(0)}${ROUGH.map((up, i) => at(i / 8)).map(({ x, y }, i) => `L${spot(x + 0.012, y - 0.085 - ROUGH[i])}`).join("")}L${spot(0.86, 0.25)}L${spot(1, 0.3)}V${H}H0Z`;

/** Eight weeks as a climb. A project moves one camp up for every week it brings proof. The bear waits at the top. */
export function Climb({ tournament: { weeks, starts }, entries, onEnter }: { tournament: Tournament; entries: EntryView[]; onEnter?: () => void }) {
  const steps = weeks + 1;
  const camps = Array.from({ length: steps }, (_, i) => ({ week: i, ...at(i / weeks) }));
  const climbers = entries.filter((e) => e.check === "in").map((e) => ({ entry: e, camp: campsOf(e.updates, starts, weeks) })).sort((a, b) => b.camp - a.camp).slice(0, FACES);
  const seen: Record<number, number> = {};

  return (
    <div className="climb">
      <Image src="/logo.png" alt="" width={384} height={346} className="climb-bear" />
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 330 150 250 260 300 430 190 560 280 700 170 830 230 960 120 1080 170 1200 90V520H0Z" fill="#3d639b" />
      </svg>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" className="climb-snow">
        <path d={RIDGE} fill="#eef6fd" />
        <path d="M1032 130 1200 156V520H905L985 400 950 300 1010 215Z" fill="#cfe1f2" />
        <path d="M600 330 655 410 610 520H820L770 430 742 290Z" fill="#dfebf7" />
        <path d={TRAIL} fill="none" stroke="#17629b" strokeWidth="5" strokeDasharray="1 14" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <ol aria-label={`The climb: a proven result, then ${weeks} weeks`}>
        {camps.map(({ week, x, y }) => (
          <li key={week} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} data-end={week === 0 || week === weeks ? "" : undefined}>
            <span>{week === 0 ? "Proven" : week === weeks ? `Week ${weeks}` : week}</span>
          </li>
        ))}
      </ol>
      {climbers.map(({ entry, camp }) => {
        const nth = (seen[camp] = (seen[camp] ?? -1) + 1);
        const { x, y } = at(camp / weeks);
        return (
          <span key={entry.id} className="climber" title={entry.project.title} style={{ left: `calc(${x * 100}% + ${nth * 26}px)`, top: `${y * 100}%` } as CSSProperties}>
            <Mark title={entry.project.title} tone={lookOf(entry.project.topic).tone} emoji={entry.project.emoji} />
          </span>
        );
      })}
      {onEnter && !climbers.length && (
        <button type="button" className="climber climber-you" style={{ left: `${at(0).x * 100}%`, top: `${at(0).y * 100}%` }} onClick={onEnter}>
          You?
        </button>
      )}
    </div>
  );
}
