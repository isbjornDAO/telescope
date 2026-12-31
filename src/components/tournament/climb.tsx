"use client";

import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { BadgeCheck } from "lucide-react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { TALL, WIDE, type Land } from "@/components/tournament/climb-land";
import { IMPACT_ICONS } from "@/components/tournament/impact-guide";
import { campsOf, findImpact, stageOf, weekOf, type EntryView, type Tournament } from "@/lib/impact";

type Point = readonly [number, number];
const n1 = (n: number) => n.toFixed(1);
const percent = (n: number) => `${(n * 100).toFixed(2)}%`;

/** A few points joined into one smooth line of many short steps. */
function smooth(points: readonly Point[]): Point[] {
  const line = points.slice(1).flatMap((c, i) => {
    const b = points[i], a = points[i - 1] ?? b, d = points[i + 2] ?? c;
    return Array.from({ length: 8 }, (_, step): Point => {
      const t = step / 8;
      const on = (k: 0 | 1) => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
      return [on(0), on(1)];
    });
  });
  return [...line, points[points.length - 1]];
}

/** Where you are after this share of a line, measured along it. */
function along(line: Point[]) {
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return (share: number): Point => {
    const want = share * far[far.length - 1];
    const i = Math.max(1, far.findIndex((f) => f >= want - 0.001));
    const t = (want - far[i - 1]) / (far[i] - far[i - 1] || 1);
    return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t];
  };
}

const SCENES = ([["wide", WIDE], ["tall", TALL]] as const).map(([name, land]) => ({ name, land, at: along(smooth(land.trail)) }));

const STAR = "M0-8C.7-1.8 1.8-.7 8 0 1.8.7.7 1.8 0 8-.7 1.8-1.8.7-8 0-1.8-.7-.7-1.8 0-8Z";
const TREE = "M0-56C3-50 6-44 11-40 13-38 11-37 8-37 11-31 15-26 19-23 21-21 19-20 15-20 17-15 21-10 26-8 28-6 26-5 22-5H3V12H-3V-5H-22C-26-5-28-6-26-8-21-10-17-15-15-20-19-20-21-21-19-23-15-26-11-31-8-37-11-37-13-38-11-40-6-44-3-50 0-56Z";
/** Dashes from one camp to the next. */
const DASHES = 9;
/** The first stretch is this much longer, so the words at the foot have room. */
const LEAD = 0.25;
/** Faces at one camp before the rest become a number. */
const FACES = 3;
/** Nobody's project: only what a climber looks like, before anybody has entered. */
const GHOSTS = ["nature", "water", "wildlife"].map((id) => findImpact(id)!);

interface SceneProps {
  name: string;
  land: Land;
  at: (share: number) => Point;
  tournament: Tournament;
  entries: EntryView[];
  won?: (id: string) => boolean;
  you?: ReactNode;
}

function Scene({ name, land: L, at, tournament: { weeks, starts, ...rest }, entries, won = () => false, you }: SceneProps) {
  const id = (part: string) => `climb-${name}-${part}`;
  const week = stageOf({ starts, ...rest }) === "running" ? weekOf({ starts, weeks }) : 0;
  const climbers = entries
    .filter((e) => e.check === "in")
    .map((e) => ({ id: e.id, project: e.project, up: campsOf(e.updates, starts, weeks), won: won(e.id) }))
    .sort((a, b) => Number(b.won) - Number(a.won));
  const camp = (i: number) => (i ? (i + LEAD) / (weeks + LEAD) : 0);
  const steps = Array.from({ length: weeks }, (_, i) => Array.from({ length: 25 }, (_, j) => at(camp(i) + ((camp(i + 1) - camp(i)) * j) / 24)).map(([x, y], j) => `${j ? "L" : "M"}${n1(x)} ${n1(y)}`).join(""));
  /** The trail is wide and near at the foot, narrow and far at the top. */
  const width = (near: number, top: number, i: number) => n1((near + ((top - near) * i) / (weeks - 1)) * L.k);
  const edge = `V${L.h + 12}H-12Z`;

  return (
    <div className="climb-scene" data-shape={name} style={{ aspectRatio: `${L.w} / ${L.h}` }}>
      <svg viewBox={`0 0 ${L.w} ${L.h}`} aria-hidden="true">
        <defs>
          <radialGradient id={id("glow")}><stop offset="0" /><stop offset=".34" /><stop offset="1" /></radialGradient>
          <linearGradient id={id("mist")} x1="0" x2="0" y1="0" y2="1">{[0, 0.12, 0.5, 1].map((o, i) => <stop key={o} offset={i / 3} stopOpacity={o} />)}</linearGradient>
          {/* Masks and not clips: a clip leaves a thin light line where two colours meet the sky. */}
          {[...L.far.map((f) => f.top), L.top].map((top, i) => <mask key={i} id={id(`top-${i}`)}><path d={top + edge} fill="#fff" /></mask>)}
        </defs>
        <g className="climb-stars">
          {L.stars.map(([x, y, size], i) => (
            <g key={i} transform={`translate(${x} ${y}) scale(${size})`}><path d={STAR} className={`star-twinkle-${(i % 4) + 1}`} /></g>
          ))}
        </g>
        <g className="climb-sun">
          <circle cx={L.sun[0]} cy={L.sun[1]} r={270 * Math.sqrt(L.k)} fill={`url(#${id("glow")})`} />
          <circle cx={L.sun[0]} cy={L.sun[1]} r={32 * Math.sqrt(L.k)} />
        </g>
        {L.far.map((f, i) => (
          <g key={i} className={`climb-far-${i + 1}`} mask={`url(#${id(`top-${i}`)})`}>
            <rect x="-12" width={L.w + 24} height={L.h + 12} />
            <path d={f.shade} />
          </g>
        ))}
        <g className="climb-snow" mask={`url(#${id(`top-${L.far.length}`)})`}>
          <rect x="-12" width={L.w + 24} height={L.h + 12} />
          <path d={L.mid} />
          <path d={L.shade} />
          <path d={L.deep} />
          <rect x="-12" y={L.h * 0.64} width={L.w + 24} height={L.h * 0.36 + 12} fill={`url(#${id("mist")})`} />
        </g>
        <g className="climb-trees">{L.trees.map(([x, y, size]) => <path key={x} d={TREE} transform={`translate(${x} ${y}) scale(${size})`} />)}</g>
        <path d={L.drift} className="climb-drift" />
        {steps.map((d, i) => (
          <g key={i} className="climb-trail" style={{ "--i": i } as CSSProperties}>
            <path d={d} strokeWidth={width(13, 7, i)} />
            <path d={d} strokeWidth={width(6, 4, i)} pathLength={i ? DASHES : DASHES + 2} strokeDasharray=".34 .66" strokeDashoffset="-.33" />
          </g>
        ))}
      </svg>
      <Image src="/logo.png" alt="" width={384} height={346} className="climb-bear" style={{ left: percent(L.bear[0] / L.w), top: percent(L.bear[1] / L.h), width: percent(L.bear[2] / L.w), clipPath: `polygon(${L.feet})` }} />
      <ol aria-label={`The climb: a proven result, then ${weeks} weeks`}>
        {Array.from({ length: weeks + 1 }, (_, i) => {
          const [x, y] = at(camp(i));
          const here = climbers.filter((c) => c.up === i);
          const ghost = climbers.length || !you ? undefined : GHOSTS[L.ghosts.indexOf(i)];
          const Icon = ghost && IMPACT_ICONS[ghost.id];
          return (
            <li key={i} style={{ left: i ? percent(x / L.w) : undefined, top: percent(y / L.h), "--i": i } as CSSProperties} aria-current={week === i && i > 0 ? "step" : undefined}>
              <span className="camp">{i === 0 ? <><BadgeCheck aria-hidden="true" />Proof</> : <>{i < weeks ? <span className="sr-only">Week </span> : "Week "}{i}</>}</span>
              {here.length > 0 && (
                // One link for each camp: faces this close together cannot each be a thumb wide.
                <a className="climbers" href={here.length > 1 ? "#entries" : `#entry-${here[0].id}`} aria-label={here.length > 1 ? `${here.length} projects` : here[0].project.title}>
                  {here.slice(0, FACES).map(({ id: entryId, project, won: first }) => (
                    <span key={entryId} title={project.title} data-won={first || undefined}><Mark title={project.title} tone={lookOf(project.topic).tone} emoji={project.emoji} /></span>
                  ))}
                  {here.length > FACES && <small>+{here.length - FACES}</small>}
                </a>
              )}
              {i === 0 && !climbers.length && you && <span className="climbers">{you}</span>}
              {ghost && Icon && <span className="climbers climber-ghost" style={{ "--tone": ghost.tone } as CSSProperties} aria-hidden="true"><Icon /></span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

interface Props {
  tournament: Tournament;
  entries: EntryView[];
  /** The favourite, once the votes are counted. */
  won?: (id: string) => boolean;
  /** Stands at the foot of the trail until somebody has entered. */
  you?: ReactNode;
  /** The words, over the sky. */
  children: ReactNode;
}

/** Eight weeks as a climb. A project moves one camp up for every week it brings proof. The bear waits at the top. */
export function Climb({ children, ...scene }: Props) {
  return (
    <section className="climb">
      <svg className="climb-sky" viewBox="0 0 1200 560" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 172C180 144 330 126 480 146S740 212 900 212 1100 160 1200 158V560H0Z" />
        <path d="M0 326C160 294 330 270 520 296S800 360 960 330 1120 290 1200 286V560H0Z" />
      </svg>
      <div className="climb-words">{children}</div>
      {SCENES.map((s) => <Scene key={s.name} {...s} {...scene} />)}
    </section>
  );
}
