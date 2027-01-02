"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Player } from "@/components/player";
import { ProjectForm, PROJECTS_URL } from "@/components/projects/project-form";
import { Mark } from "@/components/mark";
import type { AnyProject } from "@/components/projects/tile";
import { lookOf } from "@/components/projects/topics";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useWorldMutation, worldFetch } from "@/hooks/use-world";
import { stageOf, TOURNAMENT } from "@/lib/impact";
import { dollars, PAID } from "@/lib/project-votes";
import { COLUMN_LABELS, KIND_LABELS, TOPIC_LABELS } from "@/lib/world/builder-board";

interface Props {
  project: AnyProject;
  mine: boolean;
  /** Its owner has already signed it up. */
  competing: boolean;
  onClose: () => void;
  onChanged: () => void;
  /** Its vote button. */
  vote: ReactNode;
}

/** Everything about one project, over the board. */
export function ProjectWindow({ project: p, mine, competing, onClose, onChanged, vote }: Props) {
  const [editing, setEditing] = useState(false);
  const [sure, setSure] = useState(false);
  const remove = useWorldMutation(async () => {
    await worldFetch(`${PROJECTS_URL}/${p.id}`, { method: "DELETE" });
    onChanged();
    onClose();
  });
  const { ours, open } = p;
  const canEnter = mine && !competing && ["open", "running"].includes(stageOf(TOURNAMENT));
  const film = ours?.videoUrl ?? open?.video;
  const who = ours && (ours.owner.handle || `${ours.owner.address.slice(0, 6)}…${ours.owner.address.slice(-4)}`);

  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent className="happening project-window">
        <div className="project-top">
          <Mark title={p.title} tone={lookOf(p.topic).tone} logo={open?.logo} owner={open?.owner} emoji={ours?.emoji} />
          <div>
            <DialogTitle>{p.title}</DialogTitle>
            <p className="fine">
              {p.kind && `${KIND_LABELS[p.kind]} for `}{p.kind ? TOPIC_LABELS[p.topic].toLowerCase() : TOPIC_LABELS[p.topic]}
              {p.home && ` from ${[p.home.town, p.home.country].filter(Boolean).join(", ")}`}
              {ours && <>, {COLUMN_LABELS[ours.column].toLowerCase()}. By <Link href={`/profile/${ours.owner.handle ?? ours.owner.address}`}>{who}</Link></>}
            </p>
          </div>
        </div>
        {editing && ours ? (
          <ProjectForm project={ours} onDone={() => { setEditing(false); onChanged(); }} />
        ) : (
          <>
            <DialogDescription className="happening-text">{p.line}</DialogDescription>
            {p.fact && (
              <p className="window-number">
                <b>{p.fact.num}</b> {p.fact.unit} <a href={p.fact.src} target="_blank" rel="noreferrer">{p.fact.year ? `Source, ${p.fact.year}` : "Source"}</a>
              </p>
            )}
            {PAID[p.id] > 0 && (
              <p className="window-number">
                <b>{dollars(PAID[p.id])}</b> through Telescope <Link href="/community/vote">Receipts</Link>
              </p>
            )}
            {film && <Player url={film} title={`${p.title}, video`} />}
            {open && <p className="fine">It runs outside Telescope. Is it yours? List it, and it becomes your page.</p>}
            <div className="story-actions">
              {vote}
              {ours && canEnter && <Link href={`/tournaments?enter=${ours.id}`} className={buttonVariants()}>Enter the tournament</Link>}
              {ours?.threadId && <Link href={`/forum/thread/${ours.threadId}`} className={buttonVariants({ variant: canEnter ? "plain" : "sun" })}>Talk about it</Link>}
              {(open?.url || ours?.liveUrl) && <a href={open?.url ?? ours!.liveUrl!} target="_blank" rel="noreferrer" className={buttonVariants({ variant: open ? "sun" : "plain" })}>Website</a>}
              {open?.help && open.help !== open.url && <a href={open.help} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "plain" })}>Help out</a>}
              {(open?.code || ours?.repoUrl) && (open?.code ?? ours!.repoUrl) !== open?.url && <a href={open?.code ?? ours!.repoUrl!} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "plain" })}>{p.kind === "hardware" ? "Code and designs" : "Code"}</a>}
              {mine && <Button type="button" variant="plain" onClick={() => setEditing(true)}>Change it</Button>}
              {mine && <Button type="button" variant="plain" disabled={remove.isPending} onClick={() => (sure ? remove.mutate(undefined) : setSure(true))}>{sure ? "Tap again to remove it" : "Remove"}</Button>}
            </div>
            {remove.isError && <p role="alert" className="said-error">{(remove.error as Error).message}</p>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
