"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { SCENE_ART } from "@/components/projects/scene-art";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { TopicLink } from "@/components/projects/topic-line";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { strengthOf } from "@/lib/impact-score";
import { TOPIC_LABELS, type BuilderTopic, type TopicTile } from "@/lib/world/builder-board";

const STANDING = 6;
/** A higher score stands taller. */
const tall = (p: AnyProject) => 14 + (strengthOf(p.fact) ?? 0) * 0.86;

interface Props {
  tiles: TopicTile<AnyProject>[];
  onPick: (topic: BuilderTopic | null) => void;
  onOpen: (p: AnyProject) => void;
}

/** A little world for each topic, where everything that stands is a project. */
export function TopicCards({ tiles, onPick, onOpen }: Props) {
  return (
    <ul className="scenes">
      {tiles.map((tile) => <Scene key={tile.topic} tile={tile} onPick={onPick} onOpen={onOpen} />)}
    </ul>
  );
}

/** A different drawing of the same card: its name in the styles, what the faces sit in, and what hangs behind them. */
export interface Drawing { name: string; art?: ReactNode; behind?: (heights: number[]) => ReactNode }

export function Scene({ tile: { topic, count: n, cards }, drawing, onPick, onOpen }: { tile: TopicTile<AnyProject>; drawing?: Drawing } & Pick<Props, "onPick" | "onOpen">) {
  const [pointed, setPointed] = useState<AnyProject | null>(null);
  const { Icon, tone } = TOPIC_LOOK[topic];
  const ranked = [...cards].sort((a, b) => (strengthOf(b.fact) ?? 0) - (strengthOf(a.fact) ?? 0));
  const at = pointed ?? ranked[0];
  // Whoever lists one here finds it standing there, however small it still is.
  const chosen = [...ranked.filter((p) => p.ours).slice(0, 3), ...ranked.filter((p) => !p.ours)].slice(0, STANDING).sort((a, b) => ranked.indexOf(a) - ranked.indexOf(b));
  // The tallest stands in the middle, the rest step down to both sides.
  const row = chosen.reduce<AnyProject[]>((all, p, i) => (i % 2 ? [...all, p] : [p, ...all]), []);
  return (
    <li className={`scene scene-${drawing?.name ?? topic}`} style={{ "--tone": tone } as CSSProperties}>
      <h2><TopicLink to={topic} onPick={onPick}><Icon aria-hidden="true" /> {TOPIC_LABELS[topic]}</TopicLink></h2>
      <small>{n}</small>
      <div className="things" style={{ "--n": row.length } as CSSProperties}>
        {drawing?.behind?.(row.map(tall))}
        {row.map((p, i) => (
          <button
            key={p.id}
            type="button"
            className="thing"
            style={{ "--h": tall(p), "--i": i } as CSSProperties}
            onClick={() => onOpen(p)}
            onPointerEnter={() => setPointed(p)}
            onPointerLeave={() => setPointed(null)}
            onFocus={() => setPointed(p)}
            onBlur={() => setPointed(null)}
            aria-label={p.title}
          >
            <span className="thing-top">{drawing ? drawing.art : SCENE_ART[topic]}<ProjectMark project={p} /></span>
            <i />
          </button>
        ))}
      </div>
      <p><b>{at.title}</b>{at.fact ? `${at.fact.num} ${at.fact.unit}` : at.sub}</p>
    </li>
  );
}
