"use client";

import Link from "next/link";
import { Cpu, Wrench } from "lucide-react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { OPEN_PROJECTS, TEAM_PROJECTS, type Fact, type Home, type OpenProject } from "@/lib/open-projects";
import { logoOwnerOf } from "@/lib/organisations";
import { findStory } from "@/lib/stories";
import { COLUMN_LABELS, KIND_LABELS, type BoardProject, type BuilderKind, type BuilderTopic } from "@/lib/world/builder-board";

/** One shape for all three: a project somebody here listed, a team with a page here, and one that runs elsewhere. */
export interface AnyProject {
  id: string;
  title: string;
  line: string;
  topic: BuilderTopic;
  /** The shelf it sits on inside its topic. */
  sub: string;
  kind: BuilderKind | null;
  home?: Home;
  fact?: Fact;
  /** How far along it is, when it says. */
  stage?: string;
  /** Its own page here. Without one it opens in a window. */
  href?: string;
  logo?: string;
  owner?: string;
  ours?: BoardProject;
  open?: OpenProject;
}
export const fromOurs = (p: BoardProject): AnyProject => ({ id: p.id, title: p.title, line: p.summary, topic: p.topic, kind: p.kind, sub: "From people here", stage: COLUMN_LABELS[p.column], ours: p });
const fromOpen = (p: OpenProject): AnyProject => ({ id: p.id, title: p.title, line: p.line, topic: p.topic, sub: p.sub, kind: p.kind, home: p.home, fact: p.fact, logo: p.logo, owner: p.owner, open: p });

/** The teams behind the stories, then the rest. There from the start, with or without a database. */
export const KNOWN_PROJECTS: AnyProject[] = [
  ...TEAM_PROJECTS.flatMap(({ title, ...p }): AnyProject[] => {
    const story = findStory(p.id);
    return story ? [{ ...p, id: `team-${p.id}`, title: title ?? story.by, stage: story.stage, logo: p.logo ?? (story.by === "Isbjorn" ? "/logo.png" : undefined), owner: logoOwnerOf(p.id), href: `/organisations/${p.id}` }] : [];
  }),
  ...OPEN_PROJECTS.map(fromOpen),
];

export const ProjectMark = ({ project: p }: { project: AnyProject }) => <Mark title={p.title} tone={lookOf(p.topic).tone} logo={p.logo} owner={p.owner} emoji={p.ours?.emoji} />;

interface Props {
  project: AnyProject;
  onOpen: () => void;
  note?: string;
  /** Its last checked result in the tournament. */
  result?: string;
}

export function ProjectTile({ project: p, onOpen, note, result }: Props) {
  const Kind = p.kind === "hardware" ? Wrench : Cpu;
  const inside = (
    <>
      <ProjectMark project={p} />
      <b>{p.title}</b>
      <span>{p.line}</span>
      <small>
        {p.kind && <><Kind aria-hidden="true" /> {KIND_LABELS[p.kind]}</>}
        {p.home && <i>{p.home.country}</i>}
        {p.ours && <i>{p.stage}</i>}
      </small>
      {result ? <em>{result}</em> : p.fact && <strong><b>{p.fact.num}</b> {p.fact.unit}</strong>}
      {!result && note && <em>{note}</em>}
    </>
  );
  return p.href ? <Link href={p.href} className="tile">{inside}</Link> : <button type="button" className="tile" onClick={onOpen}>{inside}</button>;
}
