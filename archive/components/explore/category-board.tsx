"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import Sortable from "sortablejs";
import {
  BUILDER_COLUMNS,
  BUILDER_TOPICS,
  COLUMN_LABELS,
  TOPIC_LABELS,
  groupByTopic,
  type BuilderColumn,
  type BuilderTopic,
} from "@/lib/world/builder-board";

export interface BoardProject {
  id: string;
  title: string;
  summary: string;
  topic: BuilderTopic;
  column: BuilderColumn;
  repoUrl: string | null;
  liveUrl: string | null;
  owner: { handle: string | null; address: string };
  crew: { name: string; slug: string } | null;
}

export type BoardChange = { topic: BuilderTopic } | { column: BuilderColumn };
type OnChange = (id: string, change: BoardChange) => void;

/** One column per topic. Stage is a tag on the card, since most work is in progress. */
export function CategoryBoard({ projects, address, onChange }: { projects: BoardProject[]; address?: string; onChange: OnChange }) {
  const groups = groupByTopic(projects);
  return (
    <div className="board">
      {BUILDER_TOPICS.map((topic) => (
        // Empty columns are places to drop a card. On a phone they are only a long scroll, so they hide.
        <section key={topic} aria-label={TOPIC_LABELS[topic]} data-empty={!groups[topic].length || undefined}>
          <h2>{TOPIC_LABELS[topic]}</h2>
          <Lane topic={topic} onChange={onChange}>
            {groups[topic].map((p) => (
              <Card key={p.id} project={p} mine={Boolean(address && p.owner.address.toLowerCase() === address.toLowerCase())} onChange={onChange} />
            ))}
          </Lane>
        </section>
      ))}
    </div>
  );
}

function Lane({ topic, onChange, children }: { topic: BuilderTopic; onChange: OnChange; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    if (!ref.current) return;
    const lane = Sortable.create(ref.current, {
      group: "projects",
      sort: false,
      draggable: "[data-mine]",
      filter: "a, select",
      preventOnFilter: false,
      delay: 150,
      delayOnTouchOnly: true,
      animation: 150,
      onEnd: ({ item, from, to, oldIndex }) => {
        const next = to.dataset.topic as BuilderTopic;
        if (to === from) return;
        // React owns these elements. Put the card back and let the saved answer move it.
        from.insertBefore(item, from.children[oldIndex ?? 0] ?? null);
        if (item.dataset.id) change.current(item.dataset.id, { topic: next });
      },
    });
    return () => lane.destroy();
  }, []);

  return (
    <div ref={ref} data-topic={topic} className="lane">
      {children}
    </div>
  );
}

function Card({ project: p, mine, onChange }: { project: BoardProject; mine: boolean; onChange: OnChange }) {
  const who = p.owner.handle || `${p.owner.address.slice(0, 6)}…${p.owner.address.slice(-4)}`;
  return (
    <article data-id={p.id} data-mine={mine || undefined} className="pinned">
      <h3>{p.title}</h3>
      <p>{p.summary}</p>
      <p className="fine">
        {!mine && <em>{COLUMN_LABELS[p.column]}</em>} <Link href={`/profile/${p.owner.handle ?? p.owner.address}`}>{who}</Link>
        {p.crew && `, with ${p.crew.name}`}
      </p>
      {(p.repoUrl || p.liveUrl) && (
        <p>
          {p.liveUrl && <a href={p.liveUrl} target="_blank" rel="noreferrer" className="more-link">Try it</a>}
          {p.repoUrl && <a href={p.repoUrl} target="_blank" rel="noreferrer" className="more-link">See the code</a>}
        </p>
      )}
      {mine && (
        <div className="pinned-mine">
          <Pick label="Topic" value={p.topic} options={BUILDER_TOPICS} names={TOPIC_LABELS} onPick={(topic) => onChange(p.id, { topic })} />
          <Pick label="Stage" value={p.column} options={BUILDER_COLUMNS} names={COLUMN_LABELS} onPick={(column) => onChange(p.id, { column })} />
        </div>
      )}
    </article>
  );
}

export function Pick<T extends string>({ label, value, options, names, onPick, id }: { label?: string; id?: string; value: T; options: readonly T[]; names: Record<T, string>; onPick: (value: T) => void }) {
  return (
    <select id={id} aria-label={label} value={value} onChange={(e) => onPick(e.target.value as T)}>
      {options.map((o) => (
        <option key={o} value={o}>
          {names[o]}
        </option>
      ))}
    </select>
  );
}
