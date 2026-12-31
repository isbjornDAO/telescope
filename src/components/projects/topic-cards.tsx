"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Mark } from "@/components/mark";
import { SCENE_ART } from "@/components/projects/scene-art";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { TopicLink } from "@/components/projects/topic-line";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { Button } from "@/components/ui/button";
import { TOPIC_LABELS, type BuilderTopic, type TopicTile } from "@/lib/world/builder-board";

const STANDING = 6;
/** Ten times the number is one step taller. */
const tall = (n?: number) => (n ? Math.max(14, Math.log10(n) * 11.5 - 4) : 14);

interface Props {
  tiles: TopicTile<AnyProject>[];
  onPick: (topic: BuilderTopic | null) => void;
  onOpen: (p: AnyProject) => void;
  onAdd: (name: string) => void;
}

/** A little world for each topic, where everything that stands is a project. */
export function TopicCards({ tiles, onPick, onOpen, onAdd }: Props) {
  return (
    <ul className="scenes">
      {tiles.map((tile) => <Scene key={tile.topic} tile={tile} onPick={onPick} onOpen={onOpen} />)}
      <AddScene onAdd={onAdd} />
    </ul>
  );
}

function Scene({ tile: { topic, count: n, cards }, onPick, onOpen }: { tile: TopicTile<AnyProject> } & Pick<Props, "onPick" | "onOpen">) {
  const box = useRef<HTMLLIElement>(null);
  const [pointed, setPointed] = useState<AnyProject | null>(null);
  const [move, setMove] = useState<"wait" | "on">();
  // A finger cannot point at a world, so on a phone it builds itself when it comes into sight.
  useEffect(() => {
    if (!box.current || !matchMedia("(hover: none) and (prefers-reduced-motion: no-preference)").matches) return;
    const watch = new IntersectionObserver(([seen]) => (seen.intersectionRatio > .4 ? setMove("on") : !seen.isIntersecting && setMove("wait")), { threshold: [0, .45] });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const { Icon, tone } = TOPIC_LOOK[topic];
  const ranked = [...cards].sort((a, b) => (b.fact?.n ?? 0) - (a.fact?.n ?? 0));
  const at = pointed ?? ranked[0];
  // Whoever lists one here finds it standing there, however small it still is.
  const chosen = [...ranked.filter((p) => p.ours).slice(0, 3), ...ranked.filter((p) => !p.ours)].slice(0, STANDING).sort((a, b) => ranked.indexOf(a) - ranked.indexOf(b));
  // The tallest stands in the middle, the rest step down to both sides.
  const row = chosen.reduce<AnyProject[]>((all, p, i) => (i % 2 ? [...all, p] : [p, ...all]), []);
  return (
    <li ref={box} className={`scene scene-${topic}`} data-move={move} style={{ "--tone": tone } as CSSProperties}>
      <h2><TopicLink to={topic} onPick={onPick}><Icon aria-hidden="true" /> {TOPIC_LABELS[topic]}</TopicLink></h2>
      <small>{n}</small>
      <div className="things" style={{ "--n": row.length } as CSSProperties}>
        {row.map((p, i) => (
          <button
            key={p.id}
            type="button"
            className="thing"
            style={{ "--h": tall(p.fact?.n), "--i": i } as CSSProperties}
            onClick={() => onOpen(p)}
            onPointerEnter={() => setPointed(p)}
            onPointerLeave={() => setPointed(null)}
            onFocus={() => setPointed(p)}
            onBlur={() => setPointed(null)}
            aria-label={p.title}
          >
            <span className="thing-top">{SCENE_ART[topic]}<ProjectMark project={p} /></span>
            <i />
          </button>
        ))}
      </div>
      <p><b>{at.title}</b>{at.fact ? `${at.fact.num} ${at.fact.unit}` : at.sub}</p>
    </li>
  );
}

const TONES = Object.values(TOPIC_LOOK).map((look) => look.tone);

/** The empty plot at the end. Every letter of the name builds it one floor higher. */
function AddScene({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  const floors = Math.min(12, name.trim().length);
  return (
    <li className="scene-new" data-built={floors > 0 || undefined}>
      <form onSubmit={(e) => { e.preventDefault(); onAdd(name.trim()); }}>
        <h2>Your project goes here</h2>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="What is it called?" aria-label="Name of your project" />
        <Button type="submit">Build it</Button>
      </form>
      <div className="plots" aria-hidden="true">
        {[34, 62, 0, 48, 26].map((tall, i) =>
          tall ? (
            <span key={i} className="plot" style={{ "--tall": tall } as CSSProperties} />
          ) : (
            <span key={i} className="plot-built">
              <Mark title={name.trim() || "?"} tone="#ffd36b" />
              <span className="floors">{TONES.concat(TONES).slice(0, floors || 3).map((tone, n) => <i key={n} style={{ "--tone": tone, "--i": n } as CSSProperties} />)}</span>
            </span>
          ),
        )}
      </div>
    </li>
  );
}
