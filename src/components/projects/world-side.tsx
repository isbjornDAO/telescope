"use client";

import Link from "next/link";
import { ArrowRight, MapPin, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { byBacking, isBacked, type VotesById } from "@/lib/project-votes";
import { useMemo, type ReactNode } from "react";

const ROWS = 6;
const byNumber = (a: AnyProject, b: AnyProject) => (b.fact?.n ?? 0) - (a.fact?.n ?? 0);

interface Props {
  title: string;
  shown: AnyProject[];
  /** Several topics are on the map, so the list takes the biggest of each. */
  mixed: boolean;
  picked: AnyProject | null;
  onPick: (p: AnyProject | null) => void;
  onLit: (p: AnyProject | null) => void;
  /** Opens the window with everything about it. */
  onOpen: (p: AnyProject) => void;
  votes: VotesById;
  /** The vote button of one project. */
  vote: (p: AnyProject, word?: boolean) => ReactNode;
}

/** What you read beside the Earth: the projects people back most, then the biggest numbers, or the one project you picked. */
export function WorldSide({ title, shown, mixed, picked, onPick, onLit, onOpen, votes, vote }: Props) {
  const ranked = useMemo(() => {
    const sorted = shown.filter((p) => p.fact).sort(byNumber);
    const first = mixed ? sorted.filter((p, i) => sorted.findIndex((q) => q.topic === p.topic) === i) : sorted;
    const byNumbers = first.length >= 3 ? first : [...first, ...shown.filter((p) => !p.fact)];
    // What people voted for comes first. The numbers fill the rows that are left.
    const backed = byBacking(shown.filter((p) => isBacked(p.id, votes)), votes);
    return [...backed, ...byNumbers.filter((p) => !backed.includes(p))].slice(0, ROWS);
  }, [shown, mixed, votes]);
  const countries = new Set(shown.flatMap((p) => (p.home ? [p.home.country] : []))).size;

  if (picked) {
    const list = shown.filter((p) => p.home).sort(byNumber);
    const next = list[(list.findIndex((p) => p.id === picked.id) + 1) % list.length];
    return (
      <div className="sighting world-one" key={picked.id} role="status">
        <div className="world-who">
          <ProjectMark project={picked} />
          <div>
            <h2>{picked.title}</h2>
            {picked.home && <p><MapPin aria-hidden="true" /> {[picked.home.town, picked.home.country].filter(Boolean).join(", ")}</p>}
          </div>
        </div>
        {picked.fact && (
          <p className="world-number">
            <strong>{picked.fact.num}</strong> {picked.fact.unit}
            <a href={picked.fact.src} target="_blank" rel="noreferrer">{picked.fact.year ? `Source, ${picked.fact.year}` : "Source"}</a>
          </p>
        )}
        <p>{picked.line}</p>
        <div className="sighting-actions">
          {vote(picked, true)}
          {picked.href ? <Link href={picked.href} className={buttonVariants()}>See the project</Link> : <Button type="button" onClick={() => onOpen(picked)}>See the project</Button>}
          {next && next.id !== picked.id && <Button type="button" variant="sky" onClick={() => onPick(next)}>Next <ArrowRight aria-hidden="true" /></Button>}
          <Button type="button" variant="sky" onClick={() => onPick(null)}><X aria-hidden="true" /> Zoom out</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="world-list">
      <h2>{title}</h2>
      <p>{shown.length === 1 ? "1 project" : `${shown.length} projects`}{countries > 1 && ` in ${countries} countries`}{shown.length > 1 && ", most votes first"}</p>
      <ol>
        {ranked.map((p) => (
          <li key={p.id}>
            <button type="button" className="world-row" onClick={() => onPick(p)} onPointerEnter={(e) => e.pointerType === "mouse" && onLit(p)} onPointerLeave={() => onLit(null)} onFocus={() => onLit(p)} onBlur={() => onLit(null)}>
              <ProjectMark project={p} />
              <b>{p.title}</b>
              <span>{p.fact ? <><strong>{p.fact.num}</strong> {p.fact.unit}</> : p.home?.country}</span>
            </button>
            {vote(p)}
          </li>
        ))}
      </ol>
      <p className="world-key"><i /><i /><i /> Bigger circle, bigger number. A dot has none yet.</p>
    </div>
  );
}
