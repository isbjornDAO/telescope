"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { useAccount } from "wagmi";
import { Button } from "@/components/ui/button";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { ProjectForm, PROJECTS_URL } from "@/components/projects/project-form";
import { ProjectWindow } from "@/components/projects/project-window";
import { fromOurs, KNOWN_PROJECTS, ProjectTile, type AnyProject } from "@/components/projects/tile";
import { TopicCards, TopicMap } from "@/components/projects/topic-map";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WorldGate } from "@/components/world/world-gate";
import { useEntries } from "@/hooks/use-entries";
import { usePublicTeams } from "@/hooks/use-forum";
import { useWorldQuery } from "@/hooks/use-world";
import { amount, findImpact, nowAt } from "@/lib/impact";
import { isBuilderTopic, matchesProject, TOPIC_LABELS, topicTiles, type BoardProject, type BuilderKind, type BuilderTopic } from "@/lib/world/builder-board";

const KINDS = [
  { id: "all", label: "All" },
  { id: "software", label: "Software" },
  { id: "hardware", label: "Hardware" },
] as const;
const TOP_SEARCHES = ["Solar", "Reef", "Satellite", "Bird", "Farm"];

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
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  // An organisation's tile leads to its page here, so it waits until that page is public.
  const publicTeams = usePublicTeams();
  const known = KNOWN_PROJECTS.filter((p) => !p.href || publicTeams.some((id) => p.href === `/organisations/${id}`));
  // People's own projects come first in every topic.
  const all: AnyProject[] = [...(data?.projects ?? []).map(fromOurs), ...known];
  const found = all.filter((p) => matchesProject(p, query));
  const shown = found.filter((p) => kind === "all" || p.kind === kind);
  const tiles = topicTiles(shown);
  const searching = Boolean(query.trim());
  const list = topic || searching ? shown.filter((p) => !topic || p.topic === topic) : null;
  const open = all.find((p) => p.id === opened && !p.href);

  const hrefOf = (to: BuilderTopic | null) => (to ? `/projects?topic=${to}` : "/projects");
  const show = (id: string | null) => {
    const next = new URLSearchParams(topic ? { topic } : {});
    if (id) next.set("project", id);
    router.replace(next.size ? `/projects?${next}` : "/projects", { scroll: false });
  };
  const resultOf = (id: string) => {
    const entry = entries.find((e) => e.project.id === id && e.check === "in");
    return entry && `${amount(nowAt(entry))} ${findImpact(entry.impact)?.unit ?? ""}`.trim();
  };
  const noteOf = (id: string) => (entries.some((e) => e.project.id === id) ? "In the tournament" : undefined);

  return (
    <BuildPageShell
      title="Projects"
      actions={
        <Button type="button" onClick={() => setAdding(true)}>
          <Plus aria-hidden="true" /> Add a project
        </Button>
      }
    >
      <div className="find">
        <label className="find-box">
          <Search aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects" aria-label="Search projects" />
        </label>
        <div className="find-top" role="group" aria-label="Top searches">
          <span>Top searches</span>
          {TOP_SEARCHES.map((word) => (
            <button key={word} type="button" aria-pressed={query === word} onClick={() => setQuery(query === word ? "" : word)}>{word}</button>
          ))}
        </div>
        <div className="kinds" role="group" aria-label="Software or hardware">
          {KINDS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>
              <b>{label}</b>
              <span>{found.filter((p) => (id === "all" || p.kind === id) && (!topic || p.topic === topic)).length}</span>
            </button>
          ))}
        </div>
      </div>
      {isError && <p className="fine">Projects from people here did not load. <Button type="button" variant="link" onClick={() => void refetch()}>Try again</Button></p>}

      {list ? (
        <>
          <nav className="kinds topic-row" aria-label="Topics">
            <Link href={hrefOf(null)} scroll={false} aria-current={!topic || undefined}><b>All topics</b><span>{shown.length}</span></Link>
            {tiles.map((t) => (
              <Link key={t.topic} href={hrefOf(t.topic)} scroll={false} aria-current={topic === t.topic || undefined}><b>{TOPIC_LABELS[t.topic]}</b><span>{t.count}</span></Link>
            ))}
          </nav>
          <h2 className="sr-only" aria-live="polite">{topic ? TOPIC_LABELS[topic] : "Found"}, {list.length}</h2>
          <div className="tiles">
            {list.map((p) => <ProjectTile key={p.id} project={p} onOpen={() => show(p.id)} result={resultOf(p.id)} note={noteOf(p.id)} />)}
          </div>
          {!list.length && <p className="find-none">Nothing here yet. <Button type="button" variant="link" onClick={() => setAdding(true)}>Add the first one</Button></p>}
        </>
      ) : (
        <>
          <TopicMap tiles={tiles} hrefOf={hrefOf} />
          <TopicCards tiles={tiles} hrefOf={hrefOf} />
        </>
      )}

      {open && (
        <ProjectWindow
          key={open.id}
          project={open}
          mine={Boolean(address && open.ours?.owner.address.toLowerCase() === address.toLowerCase())}
          competing={entries.some((e) => e.project.id === open.id)}
          onClose={() => show(null)}
          onChanged={() => void refetch()}
        />
      )}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="happening project-window">
          <DialogTitle>Add a project</DialogTitle>
          <DialogDescription className="happening-text">It shows here, on your profile, and you can enter it in the tournament.</DialogDescription>
          <WorldGate message="Connect to add your project.">
            <ProjectForm onDone={(saved) => { setAdding(false); void refetch().then(() => show(saved.id)); }} />
          </WorldGate>
        </DialogContent>
      </Dialog>
    </BuildPageShell>
  );
}
