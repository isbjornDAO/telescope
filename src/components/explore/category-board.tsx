"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import Sortable from "sortablejs";
import {
  BUILDER_CATEGORIES,
  BUILDER_COLUMNS,
  CATEGORY_LABELS,
  COLUMN_LABELS,
  groupByCategory,
  type BuilderCategory,
  type BuilderColumn,
} from "@/lib/world/builder-board";

export interface BoardProject {
  id: string;
  title: string;
  summary: string;
  category: BuilderCategory;
  categoryLabel: string;
  column: BuilderColumn;
  columnLabel: string;
  repoUrl: string | null;
  liveUrl: string | null;
  owner: { handle: string | null; address: string };
  crew: { name: string; slug: string } | null;
  updatedAt: string;
}

export type BoardChange = { category: BuilderCategory } | { column: BuilderColumn };
type OnChange = (id: string, change: BoardChange) => void;

/** One column per category. Stage is a tag on the card, since most work is in progress. */
export function CategoryBoard({
  projects,
  only,
  address,
  onChange,
}: {
  projects: BoardProject[];
  only?: BuilderCategory;
  address?: string;
  onChange: OnChange;
}) {
  const groups = groupByCategory(projects);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-start">
      {BUILDER_CATEGORIES.filter((c) => !only || c === only).map((category) => (
        <section
          key={category}
          aria-label={CATEGORY_LABELS[category]}
          // Eight empty boxes are a long scroll on a phone, so they wait for wider screens.
          className={`retro-box flex-col min-h-[140px] ${groups[category].length || only ? "flex" : "hidden sm:flex"}`}
        >
          <div className="retro-box-title px-3 py-2 justify-between">
            <span className="font-bold text-xs">{CATEGORY_LABELS[category]}</span>
            <span className="text-[11px] text-muted-foreground tabular-nums">{groups[category].length}</span>
          </div>
          <Lane category={category} onChange={onChange}>
            {groups[category].map((p) => (
              <Card
                key={p.id}
                project={p}
                mine={Boolean(address && p.owner.address.toLowerCase() === address.toLowerCase())}
                onChange={onChange}
              />
            ))}
          </Lane>
        </section>
      ))}
      {!projects.length && (
        <p className="col-span-full py-4 text-center text-sm text-muted-foreground">
          Nothing pinned yet. Yours can be first.
        </p>
      )}
    </div>
  );
}

function Lane({ category, onChange, children }: { category: BuilderCategory; onChange: OnChange; children: ReactNode }) {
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
        const next = to.dataset.category as BuilderCategory;
        if (to === from) return;
        // React owns these elements. Put the card back and let the saved answer move it.
        from.insertBefore(item, from.children[oldIndex ?? 0] ?? null);
        if (item.dataset.id) change.current(item.dataset.id, { category: next });
      },
    });
    return () => lane.destroy();
  }, []);

  return (
    <div ref={ref} data-category={category} className="p-2 space-y-2 flex-1">
      {children}
    </div>
  );
}

function Card({ project: p, mine, onChange }: { project: BoardProject; mine: boolean; onChange: OnChange }) {
  return (
    <article
      data-id={p.id}
      data-mine={mine || undefined}
      className={`rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900/80 p-2.5 space-y-1.5 shadow-sm ${mine ? "cursor-grab" : ""}`}
    >
      <h3 className="text-sm font-bold leading-snug">{p.title}</h3>
      <p className="text-xs text-muted-foreground line-clamp-3">{p.summary}</p>
      {!mine && <span className="retro-profile-tag text-[11px]">{p.columnLabel}</span>}
      <p className="text-[11px] text-muted-foreground truncate">
        {p.owner.handle || `${p.owner.address.slice(0, 6)}…${p.owner.address.slice(-4)}`}
        {p.crew ? ` · ${p.crew.name}` : ""}
      </p>
      {(p.repoUrl || p.liveUrl) && (
        <div className="flex flex-wrap gap-2">
          {p.repoUrl && <CardLink href={p.repoUrl}>Repo</CardLink>}
          {p.liveUrl && <CardLink href={p.liveUrl}>Live</CardLink>}
        </div>
      )}
      {mine && (
        <div className="grid grid-cols-2 gap-1.5">
          <Pick label="Category" value={p.category} options={BUILDER_CATEGORIES} names={CATEGORY_LABELS} onPick={(category) => onChange(p.id, { category })} />
          <Pick label="Stage" value={p.column} options={BUILDER_COLUMNS} names={COLUMN_LABELS} onPick={(column) => onChange(p.id, { column })} />
        </div>
      )}
    </article>
  );
}

function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-xs font-bold text-sky-600 dark:text-sky-400 inline-flex items-center gap-0.5">
      {children} <ExternalLink className="h-3 w-3" />
    </a>
  );
}

function Pick<T extends string>({ label, value, options, names, onPick }: { label: string; value: T; options: readonly T[]; names: Record<T, string>; onPick: (value: T) => void }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onPick(e.target.value as T)}
      className="h-8 min-w-0 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-[11px]"
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {names[o]}
        </option>
      ))}
    </select>
  );
}
