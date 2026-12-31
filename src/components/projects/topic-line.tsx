"use client";

import { useEffect, useRef, type ComponentProps, type CSSProperties } from "react";
import Link from "next/link";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { TOPIC_LABELS, TOPIC_SHORT, type BuilderTopic, type TopicTile } from "@/lib/world/builder-board";

/** A real link, so it can open in a new tab. A plain tap changes the page where it is. */
export function TopicLink({ to, onPick, ...rest }: Omit<ComponentProps<typeof Link>, "href"> & { to: BuilderTopic | null; onPick: (topic: BuilderTopic | null) => void }) {
  return (
    <Link
      {...rest}
      href={to ? `/projects?topic=${to}` : "/projects"}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onPick(to);
      }}
    />
  );
}

interface Props {
  tiles: TopicTile<AnyProject>[];
  topic: BuilderTopic | null;
  onPick: (topic: BuilderTopic | null) => void;
  onLit: (topic: BuilderTopic | null) => void;
}

/** Every topic on one line, each as long as it has projects. Point at one and its blocks build up. */
export function TopicLine({ tiles, topic, onPick, onLit }: Props) {
  const line = useRef<HTMLElement>(null);
  // On a phone the line is longer than the screen, so bring the chosen one into sight.
  useEffect(() => {
    const row = line.current;
    const on = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && on) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.clientWidth) / 2, behavior: "smooth" });
  }, [topic]);

  return (
    <nav ref={line} className="topic-line" aria-label="Topics" data-picked={topic ? "" : undefined}>
      {tiles.map(({ topic: t, count: n, cards }) => {
        const { Icon, tone } = TOPIC_LOOK[t];
        return (
          <TopicLink
            key={t}
            to={t === topic ? null : t}
            onPick={onPick}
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
          </TopicLink>
        );
      })}
    </nav>
  );
}
