"use client";

import type { CSSProperties } from "react";
import { ChevronRight } from "lucide-react";
import { SCENE_ART } from "@/components/projects/scene-art";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { TopicLink } from "@/components/projects/topic-line";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { strengthOf } from "@/lib/impact-score";
import { shelvesOf, TOPIC_LABELS, type BuilderTopic, type TopicTile } from "@/lib/world/builder-board";

const STANDING = 6;
/** A higher score stands taller. */
const tall = (p: AnyProject) => 14 + (strengthOf(p.fact) ?? 0) * 0.86;

interface Props {
  tiles: TopicTile<AnyProject>[];
  onPick: (topic: BuilderTopic | null) => void;
}

/** A little world for each topic, where everything that stands is a project. What fits no topic shows on the line above only. */
export function TopicCards({ tiles, onPick }: Props) {
  return (
    <ul className="scenes">
      {tiles.filter((tile) => tile.topic !== "other").map((tile) => <Scene key={tile.topic} tile={tile} onPick={onPick} />)}
    </ul>
  );
}

/** The whole card is one way in: it opens the topic, never one project. Under it stands what the topic is sorted into. */
function Scene({ tile: { topic, count: n, cards }, onPick }: { tile: TopicTile<AnyProject> } & Pick<Props, "onPick">) {
  const { Icon, tone } = TOPIC_LOOK[topic];
  const ranked = [...cards].sort((a, b) => (strengthOf(b.fact) ?? 0) - (strengthOf(a.fact) ?? 0));
  // Whoever lists one here finds it standing there, however small it still is.
  const chosen = [...ranked.filter((p) => p.ours).slice(0, 3), ...ranked.filter((p) => !p.ours)].slice(0, STANDING).sort((a, b) => ranked.indexOf(a) - ranked.indexOf(b));
  // The tallest stands in the middle, the rest step down to both sides.
  const row = chosen.reduce<AnyProject[]>((all, p, i) => (i % 2 ? [...all, p] : [p, ...all]), []);
  return (
    <li className={`scene scene-${topic}`} style={{ "--tone": tone } as CSSProperties}>
      <h2><TopicLink to={topic} onPick={onPick} aria-label={`${TOPIC_LABELS[topic]}, ${n === 1 ? "1 project" : `${n} projects`}`}><Icon aria-hidden="true" /> {TOPIC_LABELS[topic]}</TopicLink></h2>
      <small>{n} <ChevronRight aria-hidden="true" /></small>
      <div className="things" style={{ "--n": row.length } as CSSProperties} aria-hidden="true">
        {row.map((p, i) => (
          <span key={p.id} className="thing" style={{ "--h": tall(p), "--i": i } as CSSProperties}>
            <span className="thing-top">{SCENE_ART[topic]}<ProjectMark project={p} /></span>
            <i />
          </span>
        ))}
      </div>
      <p>{shelvesOf(cards).map((shelf) => shelf.sub).join(", ")}</p>
    </li>
  );
}
