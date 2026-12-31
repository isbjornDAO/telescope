"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { useAccount } from "wagmi";
import { Button } from "@/components/ui/button";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { ProjectForm, PROJECTS_URL } from "@/components/projects/project-form";
import { ProjectWindow } from "@/components/projects/project-window";
import { fromOurs, KNOWN_PROJECTS, ProjectTile, type AnyProject } from "@/components/projects/tile";
import { TopicCards } from "@/components/projects/topic-cards";
import { TopicLine } from "@/components/projects/topic-line";
import { isPlaced, WorldMap } from "@/components/projects/world-map";
import { WorldSide } from "@/components/projects/world-side";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WorldGate } from "@/components/world/world-gate";
import { useEntries } from "@/hooks/use-entries";
import { usePublicTeams } from "@/hooks/use-forum";
import { useWorldQuery } from "@/hooks/use-world";
import { amount, findImpact, nowAt } from "@/lib/impact";
import { isBuilderTopic, matchesProject, shelvesOf, TOPIC_LABELS, topicTiles, type BoardProject, type BuilderKind, type BuilderTopic } from "@/lib/world/builder-board";

const KINDS = [
  { id: "all", label: "All" },
  { id: "software", label: "Software" },
  { id: "hardware", label: "Hardware" },
] as const;

export default function ProjectsPage() {
  const { address } = useAccount();
  const router = useRouter();
  const params = useSearchParams();
  const opened = params.get("project");
  const asked = params.get("topic");
  const topic = isBuilderTopic(asked) ? asked : null;
  const { data, isError, refetch } = useWorldQuery<{ projects: BoardProject[] }>(["builder-projects"], PROJECTS_URL);
  const { entries } = useEntries();
  const [kind, setKind] = useState<BuilderKind | "all">("all");
  const [country, setCountry] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<AnyProject | null>(null);
  const [lit, setLit] = useState<AnyProject | BuilderTopic | null>(null);
  const [named, setNamed] = useState("");
  const adding = params.has("add");
  // An organisation leads to its page here, so it waits until that page is public.
  const publicTeams = usePublicTeams();
  // People's own projects come first in every topic.
  const all: AnyProject[] = useMemo(
    () => [...(data?.projects ?? []).map(fromOurs), ...KNOWN_PROJECTS.filter((p) => !p.href || publicTeams.some((id) => p.href === `/organisations/${id}`))],
    [data, publicTeams],
  );
  const placed = useMemo(() => all.filter(isPlaced), [all]);
  const countries = useMemo(() => {
    const count = new Map<string, number>();
    for (const p of placed) count.set(p.home.country, (count.get(p.home.country) ?? 0) + 1);
    return Array.from(count).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [placed]);
  const found = useMemo(() => all.filter((p) => (kind === "all" || p.kind === kind) && (!country || p.home?.country === country) && matchesProject(p, query)), [all, kind, country, query]);
  const shown = useMemo(() => found.filter((p) => !topic || p.topic === topic), [found, topic]);
  const onMap = useMemo(() => shown.filter(isPlaced), [shown]);
  const tiles = topicTiles(found);
  const narrowed = Boolean(topic || country || query.trim());
  const open = all.find((p) => p.id === opened && !p.href);
  // A picker can take the picked one off the map.
  const one = picked && shown.includes(picked) ? picked : null;

  const pick = (p: AnyProject | null) => {
    setPicked(p);
    setLit(null);
  };

  const url = (next: { topic?: BuilderTopic | null; project?: string; add?: boolean }) => {
    const to = new URLSearchParams();
    const t = next.topic === undefined ? topic : next.topic;
    if (t) to.set("topic", t);
    if (next.project) to.set("project", next.project);
    return `/projects${to.size ? `?${to}` : ""}${next.add ? `${to.size ? "&" : "?"}add` : ""}`;
  };
  const go = (next: Parameters<typeof url>[0]) => router.push(url(next), { scroll: false });
  const resultOf = (id: string) => {
    const entry = entries.find((e) => e.project.id === id && e.check === "in");
    return entry && `${amount(nowAt(entry))} ${findImpact(entry.impact)?.unit ?? ""}`.trim();
  };
  const noteOf = (id: string) => (entries.some((e) => e.project.id === id) ? "In the tournament" : undefined);
  const openIt = (p: AnyProject) => (p.href ? router.push(p.href) : go({ project: p.id }));

  return (
    <BuildPageShell
      title="Projects"
      actions={
        <Button type="button" onClick={() => go({ add: true })}>
          <Plus aria-hidden="true" /> Add a project
        </Button>
      }
    >
      <section className="world" aria-label="Map of projects">
        <TopicLine tiles={tiles} topic={topic} hrefOf={(t) => url({ topic: t })} onLit={setLit} />
        <div className="world-body">
          <WorldMap all={placed} shown={onMap} narrowed={narrowed} picked={one} lit={lit} onPick={pick} />
          <div className="world-side">
            <div className="world-find">
              <label className="find-box">
                <Search aria-hidden="true" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${all.length} projects`} aria-label="Search projects" />
              </label>
              <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country">
                <option value="">Every country</option>
                {countries.map(([name, n]) => <option key={name} value={name}>{name} ({n})</option>)}
              </select>
              <div className="world-kinds" role="group" aria-label="Software or hardware">
                {KINDS.map(({ id, label }) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>)}
              </div>
            </div>
            <WorldSide title={topic ? TOPIC_LABELS[topic] : country || "All projects"} shown={shown} mixed={!topic} picked={one} onPick={pick} onLit={setLit} onOpen={openIt} />
          </div>
        </div>
      </section>
      {isError && <p className="fine">Projects from people here did not load. <Button type="button" variant="link" onClick={() => void refetch()}>Try again</Button></p>}

      {narrowed ? (
        <>
          <h2 className="sr-only" aria-live="polite">{topic ? TOPIC_LABELS[topic] : "Found"}, {shown.length}</h2>
          {(topic ? shelvesOf(shown) : [{ sub: "", cards: shown }]).map(({ sub, cards }) => (
            <section key={sub} className="topic-shelf">
              {sub && <h3>{sub} <small>{cards.length}</small></h3>}
              <div className="tiles">
                {cards.map((p) => <ProjectTile key={p.id} project={p} onOpen={() => openIt(p)} result={resultOf(p.id)} note={noteOf(p.id)} />)}
              </div>
            </section>
          ))}
          {!shown.length && <p className="find-none">Nothing here yet. <Button type="button" variant="link" onClick={() => go({ add: true })}>Add the first one</Button></p>}
        </>
      ) : (
        <TopicCards tiles={tiles} hrefOf={(t) => url({ topic: t })} onOpen={openIt} onAdd={(said) => { setNamed(said); go({ add: true }); }} />
      )}

      {open && (
        <ProjectWindow
          key={open.id}
          project={open}
          mine={Boolean(address && open.ours?.owner.address.toLowerCase() === address.toLowerCase())}
          competing={entries.some((e) => e.project.id === open.id)}
          onClose={() => router.replace(url({}), { scroll: false })}
          onChanged={() => void refetch()}
        />
      )}
      <Dialog open={adding} onOpenChange={(on) => !on && router.replace(url({}), { scroll: false })}>
        <DialogContent className="happening project-window">
          <DialogTitle>Add a project</DialogTitle>
          <DialogDescription className="happening-text">It shows here, on your profile, and you can enter it in the tournament.</DialogDescription>
          <WorldGate message="Connect to add your project.">
            <ProjectForm name={named} onDone={(saved) => void refetch().then(() => router.replace(url({ project: saved.id }), { scroll: false }))} />
          </WorldGate>
        </DialogContent>
      </Dialog>
    </BuildPageShell>
  );
}
