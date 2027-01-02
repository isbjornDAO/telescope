"use client";

import "./looks.css";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { KNOWN_PROJECTS, ProjectMark, type AnyProject } from "@/components/projects/tile";
import { Scene, type Drawing } from "@/components/projects/topic-cards";
import { TopicLine } from "@/components/projects/topic-line";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { IMPACT_ICONS } from "@/components/tournament/result";
import { buttonVariants } from "@/components/ui/button";
import { IMPACTS } from "@/lib/impact";
import { strengthOf } from "@/lib/impact-score";
import { TOPIC_LABELS, TOPIC_SHORT, topicTiles } from "@/lib/world/builder-board";

const TILES = topicTiles<AnyProject>(KNOWN_PROJECTS);
const ENERGY = TILES.find((t) => t.topic === "energy")!;
const nothing = () => {};

/** Cables from one pylon to the next, hanging a little. */
const Cables = ({ heights }: { heights: number[] }) => {
  const top = (h: number) => 150 - h - 14;
  const d = heights.slice(1).map((h, i) => {
    const [x1, y1, x2, y2] = [i * 72 + 36, top(heights[i]), (i + 1) * 72 + 36, top(h)];
    return `M${x1} ${y1}Q${(x1 + x2) / 2} ${Math.max(y1, y2) + 16} ${x2} ${y2}`;
  }).join("");
  return <svg className="cables" viewBox={`0 0 ${heights.length * 72} 150`} preserveAspectRatio="none" style={{ maxWidth: heights.length * 72 }} aria-hidden="true"><path d={d} /><path d={d} /></svg>;
};

const DRAWINGS: { label: string; drawing?: Drawing }[] = [
  { label: "A. Night grid", drawing: { name: "energy-grid", behind: (heights) => <Cables heights={heights} /> } },
  { label: "B. Solar farm", drawing: { name: "energy-solar", art: <svg viewBox="0 0 64 44"><path d="M12 2h40l10 40H2z" /><path d="M22 2l-5 40M32 2v40M42 2l5 40M9 14h46M6 27h52" /></svg>, behind: () => <i className="big-sun" /> } },
  { label: "C. Batteries", drawing: { name: "energy-battery" } },
  { label: "D. Town after dark", drawing: { name: "energy-town", behind: () => <i className="big-moon" /> } },
  { label: "E. Turbines, as now" },
];

const names = (n: number) => (n === 1 ? "1 project" : `${n} projects`);

/** Every project is a bar, as tall as its score. Point at a topic and its bars show their faces. */
const Skyline = () => (
  <div className="sky-strip">
    {TILES.map(({ topic, count, cards }) => {
      const { Icon, tone } = TOPIC_LOOK[topic];
      return (
        <a key={topic} href={`/projects?topic=${topic}`} aria-label={`${TOPIC_LABELS[topic]}, ${names(count)}`} style={{ "--tone": tone, "--share": count } as CSSProperties}>
          <span className="bars">{cards.slice(0, 12).map((p, i) => <i key={p.id} style={{ "--h": strengthOf(p.fact) ?? 6, "--i": i } as CSSProperties}><ProjectMark project={p} /></i>)}</span>
          <span className="line-name"><Icon aria-hidden="true" /> <b>{TOPIC_SHORT[topic]}</b> <small>{count}</small></span>
        </a>
      );
    })}
  </div>
);

/** Every topic is a planet, as big as it has projects. Point at one and they come round it as moons. */
const Planets = () => (
  <div className="planet-strip">
    {TILES.map(({ topic, count, cards }) => {
      const { Icon, tone } = TOPIC_LOOK[topic];
      const moons = cards.slice(0, 7);
      return (
        <a key={topic} href={`/projects?topic=${topic}`} aria-label={`${TOPIC_LABELS[topic]}, ${names(count)}`} style={{ "--tone": tone, "--d": 34 + count * 1.7, "--n": moons.length } as CSSProperties}>
          <span className="planet"><Icon aria-hidden="true" />{moons.map((p, i) => <i key={p.id} style={{ "--i": i } as CSSProperties}><ProjectMark project={p} /></i>)}</span>
          <b>{TOPIC_SHORT[topic]}</b>
          <small>{count}</small>
        </a>
      );
    })}
  </div>
);

/** Every topic is a card with its icon. Point at one and its projects fan out like a hand of cards. */
const Fan = () => (
  <div className="fan-strip">
    {TILES.map(({ topic, count, cards }) => {
      const { Icon, tone } = TOPIC_LOOK[topic];
      const hand = cards.slice(0, 5);
      return (
        <a key={topic} href={`/projects?topic=${topic}`} aria-label={`${TOPIC_LABELS[topic]}, ${names(count)}`} style={{ "--tone": tone } as CSSProperties}>
          <span className="hand">{hand.map((p, i) => <i key={p.id} style={{ "--o": i - (hand.length - 1) / 2 } as CSSProperties}><ProjectMark project={p} /></i>)}</span>
          <span className="fan-card"><Icon aria-hidden="true" /><b>{TOPIC_SHORT[topic]}</b><small>{count}</small></span>
        </a>
      );
    })}
  </div>
);

const STRIPS: { label: string; strip: ReactNode }[] = [
  { label: "A. Skyline", strip: <Skyline /> },
  { label: "B. Planets", strip: <Planets /> },
  { label: "C. Cards", strip: <Fan /> },
  { label: "D. Line, as now", strip: <TopicLine tiles={TILES} topic={null} onPick={nothing} onLit={nothing} /> },
];

const Words = ({ title }: { title: string }) => (
  <div className="look-words">
    <h3>{title}</h3>
    <p>Bring a result you can prove, then make it grow.</p>
    <div><span className={buttonVariants()}>Register your project</span> <b>Opens 2027</b></div>
  </div>
);

/** Eight weeks as the ring round a lens, with a kind of impact on each. */
const Lens = () => (
  <section className="look-lens">
    <Words title="8 weeks to move one number" />
    <div className="lens-ring">
      <Image src="/sat/svalbard.webp" alt="" width={800} height={500} />
      {IMPACTS.map(({ id, name, tone }, i) => {
        const Icon = IMPACT_ICONS[id];
        return <span key={id} style={{ "--i": i, "--tone": tone } as CSSProperties}><em><Icon aria-hidden="true" /><b>{name}</b></em></span>;
      })}
    </div>
  </section>
);

/** Three blocks of ice, still empty, and the bear on top. */
const Podium = () => (
  <section className="look-podium">
    <Words title="Who changes the most in 8 weeks?" />
    <div className="podium">
      {[2, 1, 3].map((place) => (
        <div key={place} data-place={place}>
          {place === 1 && <Image src="/logo.png" alt="" width={384} height={346} />}
          <span>?</span>
          <b>{place}</b>
        </div>
      ))}
    </div>
  </section>
);

export function Looks() {
  return (
    <div className="build looks">
      <h1 className="page-title">Pick a look</h1>
      <p>Point at each one to see it move. This page only shows on a preview.</p>
      <h2 id="energy">Energy</h2>
      <ul className="scenes">
        {DRAWINGS.map(({ label, drawing }) => <li key={label}><p>{label}</p><ul><Scene tile={ENERGY} drawing={drawing} onPick={nothing} onOpen={nothing} /></ul></li>)}
      </ul>
      <h2 id="strips">Categories</h2>
      {STRIPS.map(({ label, strip }) => <div key={label}><p>{label}</p><div className="world">{strip}</div></div>)}
      <h2 id="tournaments">Tournaments</h2>
      <p>A. Lanes: on the Tournaments page now</p>
      <p>B. Lens</p>
      <Lens />
      <p>C. Podium</p>
      <Podium />
    </div>
  );
}
