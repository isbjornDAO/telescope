"use client";

import { useState, type CSSProperties } from "react";
import { Mark } from "@/components/mark";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { TopicLink } from "@/components/projects/topic-line";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { Button } from "@/components/ui/button";
import { TOPIC_LABELS, type BuilderTopic, type TopicTile } from "@/lib/world/builder-board";

const TOWERS = 8;
/** Ten times the number is one floor more. */
const tall = (n?: number) => (n ? 14 + Math.log10(n) * 7.4 : 5);

interface Props {
  tiles: TopicTile<AnyProject>[];
  onPick: (topic: BuilderTopic | null) => void;
  onOpen: (p: AnyProject) => void;
  onAdd: (name: string) => void;
}

/** A small town for each topic: a tower for every project, as tall as its number is big. */
export function TopicCards({ tiles, onPick, onOpen, onAdd }: Props) {
  return (
    <ul className="towns">
      {tiles.map(({ topic, count: n, cards }) => {
        const { Icon, tone } = TOPIC_LOOK[topic];
        const ranked = [...cards].sort((a, b) => (b.fact?.n ?? 0) - (a.fact?.n ?? 0));
        const top = ranked[0];
        // Whoever lists one here finds it in the town, however small it still is.
        const built = [...ranked.filter((p) => p.ours).slice(0, 3), ...ranked.filter((p) => !p.ours)].slice(0, TOWERS).sort((a, b) => ranked.indexOf(a) - ranked.indexOf(b));
        // The tallest stands in the middle, the rest step down to both sides.
        const town = built.reduce<AnyProject[]>((row, p, i) => (i % 2 ? [...row, p] : [p, ...row]), []);
        return (
          <li key={topic} className="town" style={{ "--tone": tone } as CSSProperties}>
            <h2><TopicLink to={topic} onPick={onPick}><Icon aria-hidden="true" /> {TOPIC_LABELS[topic]}</TopicLink></h2>
            <small>{n}</small>
            <div className="towers">
              {town.map((p, i) => (
                <button key={p.id} type="button" className="tower" onClick={() => onOpen(p)} aria-label={p.title} style={{ "--tall": tall(p.fact?.n), "--i": i } as CSSProperties}>
                  <ProjectMark project={p} />
                  <i />
                  <span className="tower-says" aria-hidden="true"><b>{p.fact ? p.fact.num : p.title}</b> {p.fact ? p.fact.unit : ""}</span>
                </button>
              ))}
            </div>
            <p className="town-says">{top.fact ? <><b>{top.fact.num}</b> {top.fact.unit}</> : top.line}</p>
          </li>
        );
      })}
      <AddTown onAdd={onAdd} />
    </ul>
  );
}

const TONES = Object.values(TOPIC_LOOK).map((look) => look.tone);

/** The empty plot at the end of the street. Every letter of the name builds it one floor higher. */
function AddTown({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  const floors = Math.min(12, name.trim().length);
  return (
    <li className="town town-new" data-built={floors > 0 || undefined}>
      <form onSubmit={(e) => { e.preventDefault(); onAdd(name.trim()); }}>
        <h2>Your project goes here</h2>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="What is it called?" aria-label="Name of your project" />
        <Button type="submit">Build it</Button>
      </form>
      <div className="towers" aria-hidden="true">
        {[34, 62, 0, 48, 26].map((tall, i) =>
          tall ? (
            <span key={i} className="plot" style={{ "--tall": tall, "--i": i } as CSSProperties} />
          ) : (
            <span key={i} className="tower" style={{ "--i": i } as CSSProperties}>
              <Mark title={name.trim() || "?"} tone="#ffd36b" />
              <span className="floors">{TONES.concat(TONES).slice(0, floors || 3).map((tone, n) => <i key={n} style={{ "--tone": tone, "--i": n } as CSSProperties} />)}</span>
            </span>
          ),
        )}
      </div>
    </li>
  );
}
