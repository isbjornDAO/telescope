"use client";

import { useMemo, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Trophy, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { lookOf } from "@/components/projects/topics";
import { rankOf, strengthOf } from "@/lib/impact-score";

const ROWS = 6;
const byStrength = (a: AnyProject, b: AnyProject) => (strengthOf(b.fact) ?? 0) - (strengthOf(a.fact) ?? 0);

interface Props {
  title: string;
  /** Everything there is, for the place a project has this year. */
  all: AnyProject[];
  shown: AnyProject[];
  year: number;
  /** A topic, a country or a search is on. */
  narrowed: boolean;
  picked: AnyProject | null;
  onPick: (p: AnyProject | null) => void;
  onLit: (p: AnyProject | null) => void;
  /** Opens the window with everything about it. */
  onOpen: (p: AnyProject) => void;
  /** Opens the whole board, and how a score is made. */
  onBoard: () => void;
  /** The way back to all of a country, when only one of its topics is open. */
  more?: { label: string; onPick: () => void };
  /** The vote button of one project. */
  vote: (p: AnyProject, word?: boolean) => ReactNode;
}

/** What you read beside the Earth: this year's board, or the one project you picked. */
export function WorldSide({ title, all, shown, year, narrowed, picked, onPick, onLit, onOpen, onBoard, more, vote }: Props) {
  const overall = useMemo(() => rankOf(all, year), [all, year]);
  const rows = useMemo(() => {
    const ranked = rankOf(shown, year);
    const scored = new Set(ranked.map((r) => r.project.id));
    // Those without a score this year still belong in the list of a country or a topic.
    const rest = narrowed ? shown.filter((p) => !scored.has(p.id)).sort(byStrength) : [];
    return [...ranked.map((r) => ({ p: r.project, score: r.score as number | undefined, place: r.place as number | undefined })), ...rest.map((p) => ({ p, score: undefined, place: undefined }))].slice(0, ROWS);
  }, [shown, year, narrowed]);
  const begun = overall.some((r) => r.project.fact?.year === year);

  if (picked) {
    const list = shown.filter((p) => p.home).sort(byStrength);
    const next = list[(list.findIndex((p) => p.id === picked.id) + 1) % list.length];
    const mine = overall.find((r) => r.project.id === picked.id);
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
        <button type="button" className="world-score" style={{ "--score": mine?.score ?? 0, "--tone": lookOf(picked.topic).tone } as CSSProperties} onClick={onBoard}>
          {mine ? <><b>{mine.score}</b> out of 100, number {mine.place} in {year}</> : <>No score for {year}: {picked.fact ? (picked.fact.year ? `its number is from ${picked.fact.year}` : "its number has no date") : "it has no number yet"}</>}
        </button>
        <div className="sighting-actions">
          {vote(picked, true)}
          {picked.href ? <Link href={picked.href} className={buttonVariants()}>See the project</Link> : <Button type="button" onClick={() => onOpen(picked)}>See the project</Button>}
          {next && next.id !== picked.id && <Button type="button" variant="sky" onClick={() => onPick(next)}>Next <ArrowRight aria-hidden="true" /></Button>}
          <Button type="button" variant="sky" onClick={() => onPick(null)}><X aria-hidden="true" /> Back</Button>
        </div>
      </div>
    );
  }
  const count = shown.length === 1 ? "1 project" : `${shown.length} projects`;
  return (
    <div className="world-list">
      <h2>{title}</h2>
      <p>{narrowed ? (shown.length ? `${count}, best impact score first` : "No projects here yet") : begun ? "Who changed the most this year" : `Nobody has a ${year} number yet, so this is where ${year - 1} left them`}</p>
      {more && <Button type="button" variant="link" onClick={more.onPick}>{more.label}</Button>}
      <ol>
        {rows.map(({ p, score, place }) => (
          <li key={p.id}>
            <button type="button" className="world-row" style={{ "--score": score ?? 0, "--tone": lookOf(p.topic).tone } as CSSProperties} onClick={() => onPick(p)} onPointerEnter={(e) => e.pointerType === "mouse" && onLit(p)} onPointerLeave={() => onLit(null)} onFocus={() => onLit(p)} onBlur={() => onLit(null)}>
              <span className="place">{place ?? "–"}</span>
              <ProjectMark project={p} />
              <b>{p.title}</b>
              <span className="row-fact">{p.fact ? `${p.fact.num} ${p.fact.unit}${score ? "" : p.fact.year ? `, from ${p.fact.year}` : ", no date"}` : "No number yet"}</span>
              <strong aria-label={score ? `Score ${score}` : "No score"}>{score ?? ""}</strong>
            </button>
            {vote(p)}
          </li>
        ))}
      </ol>
      <p className="world-key"><i /><i /><i /> Bigger circle, more impact.</p>
      <Button type="button" variant="link" onClick={onBoard}><Trophy aria-hidden="true" /> Whole board, and how we score</Button>
    </div>
  );
}
