"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Cpu, Wrench } from "lucide-react";
import { Mark } from "@/components/mark";
import { lookOf } from "@/components/projects/topics";
import { COUNTRIES, isCountry } from "@/lib/countries";
import { amount, findImpact, nowAt, type EntryView } from "@/lib/impact";
import { MEASURE_OF_IMPACT } from "@/lib/impact-score";
import { OPEN_PROJECTS, TEAM_PROJECTS, type Fact, type Home, type OpenProject } from "@/lib/open-projects";
import { logoOwnerOf } from "@/lib/organisations";
import { dollars, PAID } from "@/lib/project-votes";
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
/** A checked result in the tournament, as a number like the others. */
function factOf(e: EntryView): Fact | undefined {
  const of = MEASURE_OF_IMPACT[e.impact];
  if (e.check !== "in" || !of) return undefined;
  const last = e.updates[e.updates.length - 1] ?? { proof: e.proof, at: e.provenAt };
  return { n: nowAt(e), num: amount(nowAt(e)), of, unit: findImpact(e.impact)?.unit ?? "", year: new Date(last.at).getUTCFullYear(), src: last.proof };
}

/** One that somebody here listed. A checked result in the tournament is its number, so its circle grows with it. */
export const fromOurs = (p: BoardProject, entry?: EntryView): AnyProject => ({
  id: p.id,
  title: p.title,
  line: p.summary,
  topic: p.topic,
  kind: p.kind,
  sub: "From people here",
  stage: COLUMN_LABELS[p.column],
  home: isCountry(p.country) ? { country: p.country, at: COUNTRIES[p.country] } : undefined,
  fact: entry && factOf(entry),
  ours: p,
});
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
  /** Its vote button, where people can vote. */
  vote?: ReactNode;
}

/** The name opens it, and that tap reaches over the whole tile. The vote sits on top, so it is a tap of its own. */
export function ProjectTile({ project: p, onOpen, note, vote }: Props) {
  const Kind = p.kind === "hardware" ? Wrench : Cpu;
  const paid = PAID[p.id];
  return (
    <div className="tile">
      <ProjectMark project={p} />
      {p.href ? <Link href={p.href} className="tile-open"><b>{p.title}</b></Link> : <button type="button" className="tile-open" onClick={onOpen}><b>{p.title}</b></button>}
      <span>{p.line}</span>
      <div className="tile-foot">
        <small>
          {p.kind && <><Kind aria-hidden="true" /> {KIND_LABELS[p.kind]}</>}
          {p.home && <i>{p.home.country}</i>}
          {p.ours && <i>{p.stage}</i>}
        </small>
        {vote}
      </div>
      {paid > 0 && <strong><b>{dollars(paid)}</b> through Telescope</strong>}
      {p.fact && <strong><b>{p.fact.num}</b> {p.fact.unit}</strong>}
      {note && <em>{note}</em>}
    </div>
  );
}
