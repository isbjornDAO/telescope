"use client";

import { Cpu, Wrench } from "lucide-react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import type { OpenProject } from "@/lib/open-projects";
import { KIND_LABELS, type BoardProject, type BuilderKind, type BuilderTopic } from "@/lib/world/builder-board";

/** One shape for both: a project somebody here listed, and an open one that runs elsewhere. */
export interface AnyProject {
  id: string;
  title: string;
  line: string;
  topic: BuilderTopic;
  kind: BuilderKind | null;
  ours?: BoardProject;
  open?: OpenProject;
}
export const fromOurs = (p: BoardProject): AnyProject => ({ id: p.id, title: p.title, line: p.summary, topic: p.topic, kind: p.kind, ours: p });
export const fromOpen = (p: OpenProject): AnyProject => ({ id: p.id, title: p.title, line: p.line, topic: p.topic, kind: p.kind, open: p });

export function ProjectTile({ project: p, onOpen, note }: { project: AnyProject; onOpen: () => void; note?: string }) {
  const Kind = p.kind === "hardware" ? Wrench : Cpu;
  return (
    <button type="button" className="tile" onClick={onOpen}>
      <Mark title={p.title} tone={lookOf(p.topic).tone} owner={p.open?.owner} emoji={p.ours?.emoji} />
      <b>{p.title}</b>
      <span>{p.line}</span>
      {note ? <em>{note}</em> : p.kind && <small><Kind aria-hidden="true" /> {KIND_LABELS[p.kind]}</small>}
    </button>
  );
}
