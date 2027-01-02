"use client";

import type { CSSProperties } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ProjectMark, type AnyProject } from "@/components/projects/tile";
import { lookOf } from "@/components/projects/topics";
import { GOALS, isFresh, KINDS, rankOf, type ScoreKind } from "@/lib/impact-score";

const KIND_NAMES = Object.keys(KINDS) as ScoreKind[];

interface Props {
  projects: AnyProject[];
  year: number;
  onOpen: (p: AnyProject) => void;
  onClose: () => void;
}

/** The whole board for this year, and in plain words how a score is made. */
export function BoardWindow({ projects, year, onOpen, onClose }: Props) {
  const ranked = rankOf(projects, year);
  const waiting = projects.filter((p) => !isFresh(p.fact, year));
  const begun = ranked.some((r) => r.project.fact?.year === year);
  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent className="happening project-window board-window">
        <DialogTitle>Impact {year}</DialogTitle>
        <DialogDescription className="happening-text">
          A tonne and a whale cannot be compared, so every number runs towards a goal of its own kind. Reaching it earns full points, and each ten times smaller takes off 10.
        </DialogDescription>
        <ul className="board-kinds">
          {KIND_NAMES.map((kind) => (
            <li key={kind} style={{ "--score": KINDS[kind].top } as CSSProperties}><b>{KINDS[kind].name}</b> up to {KINDS[kind].top}</li>
          ))}
        </ul>
        <p className="fine">Only a number from {year - 1} or {year} counts. {begun ? "" : `It is early, and nobody has published one for ${year} yet, so everyone starts from ${year - 1}.`}</p>
        <ol className="board-list">
          {ranked.map(({ project: p, score, place }) => (
            <li key={p.id} style={{ "--score": score, "--tone": lookOf(p.topic).tone } as CSSProperties}>
              <span className="place">{place}</span>
              <ProjectMark project={p} />
              <button type="button" onClick={() => onOpen(p)}><b>{p.title}</b></button>
              <span>{p.fact!.num} {p.fact!.unit}, <a href={p.fact!.src} target="_blank" rel="noreferrer">{p.fact!.year}</a></span>
              <strong>{score}</strong>
            </li>
          ))}
        </ol>
        <details>
          <summary>The goals</summary>
          <p className="fine">We picked these, so tell us in Community if one is wrong.</p>
          <dl className="board-goals">
            {Object.values(GOALS).map(({ name, says, kind }) => <div key={name}><dt>{name}</dt><dd>{says} <small>{KINDS[kind].top}</small></dd></div>)}
          </dl>
        </details>
        {waiting.length > 0 && (
          <details>
            <summary>{waiting.length} without a score yet</summary>
            <p className="fine">Their number is older, has no date, or is missing.</p>
            <p className="board-waiting">{waiting.map((p) => `${p.title}${p.fact?.year ? ` (${p.fact.year})` : ""}`).join(", ")}</p>
          </details>
        )}
      </DialogContent>
    </Dialog>
  );
}
