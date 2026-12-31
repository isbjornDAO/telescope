import Link from "next/link";
import type { CSSProperties } from "react";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { TOPIC_LABELS, TOPIC_SHORT, type BuilderTopic, type TopicTile } from "@/lib/world/builder-board";

interface Props {
  tiles: TopicTile<AnyProject>[];
  topic: BuilderTopic | null;
  hrefOf: (topic: BuilderTopic | null) => string;
  onLit: (topic: BuilderTopic | null) => void;
}

/** Every topic on one line, each as long as it has projects. Point at one and its blocks build up. */
export function TopicLine({ tiles, topic, hrefOf, onLit }: Props) {
  return (
    <nav className="topic-line" aria-label="Topics" data-picked={topic ? "" : undefined}>
      {tiles.map(({ topic: t, count: n, cards }) => {
        const { Icon, tone } = TOPIC_LOOK[t];
        return (
          <Link
            key={t}
            href={hrefOf(t === topic ? null : t)}
            scroll={false}
            style={{ "--share": n, "--tone": tone } as CSSProperties}
            aria-current={t === topic || undefined}
            aria-label={`${TOPIC_LABELS[t]}, ${n === 1 ? "1 project" : `${n} projects`}`}
            onPointerEnter={(e) => e.pointerType === "mouse" && onLit(t)}
            onPointerLeave={() => onLit(null)}
          >
            <span className="line-bar" aria-hidden="true">
              {cards.slice(0, 9).map((p, i) => <span key={p.id} style={{ "--i": i } as CSSProperties}><ProjectMark project={p} /></span>)}
            </span>
            <span className="line-name"><Icon aria-hidden="true" /> <b>{TOPIC_SHORT[t]}</b> <small>{n}</small></span>
          </Link>
        );
      })}
    </nav>
  );
}
