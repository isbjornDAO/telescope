"use client";

import { useState, type CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Cpu, LayoutGrid, Plus, Wrench } from "lucide-react";
import { useAccount } from "wagmi";
import { Button } from "@/components/ui/button";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { ProjectForm, PROJECTS_URL } from "@/components/projects/project-form";
import { ProjectWindow } from "@/components/projects/project-window";
import { fromOpen, fromOurs, ProjectTile, type AnyProject } from "@/components/projects/tile";
import { TOPIC_LOOK } from "@/components/projects/topics";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WorldGate } from "@/components/world/world-gate";
import { useEntries } from "@/hooks/use-entries";
import { useWorldQuery } from "@/hooks/use-world";
import { OPEN_PROJECTS } from "@/lib/open-projects";
import { BUILDER_TOPICS, TOPIC_LABELS, type BoardProject, type BuilderKind } from "@/lib/world/builder-board";

const KINDS = [
  { id: "all", label: "Everything", Icon: LayoutGrid },
  { id: "software", label: "Software", Icon: Cpu },
  { id: "hardware", label: "Hardware", Icon: Wrench },
] as const;

export default function ProjectsPage() {
  const { address } = useAccount();
  const router = useRouter();
  const opened = useSearchParams().get("project");
  const { data, isError, refetch } = useWorldQuery<{ projects: BoardProject[] }>(["builder-projects"], PROJECTS_URL);
  const { entries } = useEntries();
  const [kind, setKind] = useState<BuilderKind | "all">("all");
  const [adding, setAdding] = useState(false);
  // People's own projects come first in every category. The open ones are there from the start.
  const all: AnyProject[] = [...(data?.projects ?? []).map(fromOurs), ...OPEN_PROJECTS.map(fromOpen)];
  const shown = all.filter((p) => kind === "all" || p.kind === kind);
  const open = all.find((p) => p.id === opened);
  const show = (id: string | null) => router.replace(id ? `/projects?project=${id}` : "/projects", { scroll: false });

  return (
    <BuildPageShell
      title="Projects"
      actions={
        <Button type="button" onClick={() => setAdding(true)} >
          <Plus aria-hidden="true" /> Add your project
        </Button>
      }
    >
      <div className="kinds" role="group" aria-label="Kind of project">
        {KINDS.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>
            <Icon aria-hidden="true" />
            <b>{label}</b>
            <span>{all.filter((p) => id === "all" || p.kind === id).length}</span>
          </button>
        ))}
      </div>
      {isError && <p className="fine">Projects from people here did not load. <Button type="button" variant="link" onClick={() => void refetch()}>Try again</Button></p>}

      <div className="isles">
        {BUILDER_TOPICS.map((topic) => {
          const here = shown.filter((p) => p.topic === topic);
          const { Icon, tone } = TOPIC_LOOK[topic];
          if (!here.length) return null;
          return (
            <section key={topic} className="isle" data-few={here.length <= 3 || undefined} style={{ "--tone": tone } as CSSProperties} aria-labelledby={`topic-${topic}`}>
              <h2 id={`topic-${topic}`}><Icon aria-hidden="true" /> {TOPIC_LABELS[topic]}</h2>
              <div className="tiles">
                {here.map((p) => (
                  <ProjectTile key={p.id} project={p} onOpen={() => show(p.id)} note={entries.some((e) => e.project.id === p.id) ? "In the tournament" : undefined} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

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
          <DialogTitle>Add your project</DialogTitle>
          <DialogDescription className="happening-text">It shows here, on your profile, and you can enter it in the tournament.</DialogDescription>
          <WorldGate message="Connect to add your project.">
            <ProjectForm onDone={(saved) => { setAdding(false); void refetch().then(() => show(saved.id)); }} />
          </WorldGate>
        </DialogContent>
      </Dialog>
    </BuildPageShell>
  );
}
