"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useAccount } from "wagmi";
import { BuildPageShell } from "@/components/build/build-page-shell";
import { CategoryBoard, Pick, type BoardChange, type BoardProject } from "@/components/explore/category-board";
import { PhotoPanel } from "@/components/photo-panel";
import { WorldGate } from "@/components/world/world-gate";
import { useWorldMutation, useWorldQuery, worldFetch } from "@/hooks/use-world";
import { BUILDER_COLUMNS, BUILDER_TOPICS, COLUMN_LABELS, TOPIC_LABELS, type BuilderColumn, type BuilderTopic } from "@/lib/world/builder-board";

const URL = "/api/world/builder-projects";

export default function ProjectsPage() {
  const { address } = useAccount();
  const { data, isPending, isError, refetch } = useWorldQuery<{ projects: BoardProject[] }>(["builder-projects"], URL);
  const [writing, setWriting] = useState(false);
  const move = useWorldMutation(async ({ id, ...change }: { id: string } & BoardChange) => {
    await worldFetch(`${URL}/${id}`, { method: "PATCH", body: change });
    await refetch();
  });
  const projects = data?.projects ?? [];

  return (
    <BuildPageShell
      title="Projects"
      description="What people are building for the climate. Pin yours, find someone to build with."
      actions={
        <button type="button" onClick={() => setWriting((v) => !v)} className={writing ? "retro-btn retro-btn-gray" : "sun-button"} aria-expanded={writing}>
          {writing ? "Cancel" : <><Plus aria-hidden /> Pin a project</>}
        </button>
      }
    >
      {writing && (
        <WorldGate message="Sign in to pin a project.">
          <NewCard onDone={() => { setWriting(false); refetch(); }} />
        </WorldGate>
      )}

      {isPending ? (
        <div className="board" aria-busy="true" aria-label="Loading projects">
          {BUILDER_TOPICS.slice(0, 4).map((t) => <i key={t} className="waiting" />)}
        </div>
      ) : isError ? (
        <div className="nothing">
          <p>The board did not load.</p>
          <button type="button" className="retro-btn retro-btn-gray" onClick={() => refetch()}>Try again</button>
        </div>
      ) : projects.length ? (
        <CategoryBoard projects={projects} address={address} onChange={(id, change) => move.mutate({ id, ...change })} />
      ) : (
        <PhotoPanel photo="watttime">
          <h2>Nothing pinned yet</h2>
          <p>A half-formed idea is enough. Pin it, and people can find you and join in.</p>
        </PhotoPanel>
      )}
      {move.isError && <p role="alert" className="said-error">{(move.error as Error).message || "That did not save. Try again."}</p>}
    </BuildPageShell>
  );
}

function NewCard({ onDone }: { onDone: () => void }) {
  const [topic, setTopic] = useState<BuilderTopic>("energy");
  const [column, setColumn] = useState<BuilderColumn>("EXPLORING");
  const pin = useWorldMutation(async (body: Record<string, unknown>) => {
    await worldFetch(URL, { method: "POST", body });
    onDone();
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    pin.mutate({ title: text("title"), summary: text("summary"), topic, column, liveUrl: text("liveUrl"), repoUrl: text("repoUrl") });
  };

  return (
    <form className="form" onSubmit={submit}>
      <label className="form-wide">Name<input name="title" required minLength={2} maxLength={120} autoFocus /></label>
      <label className="form-wide">What are you building?<textarea name="summary" required minLength={10} maxLength={800} rows={3} /></label>
      <label>Topic<Pick value={topic} options={BUILDER_TOPICS} names={TOPIC_LABELS} onPick={setTopic} /></label>
      <label>How far along?<Pick value={column} options={BUILDER_COLUMNS} names={COLUMN_LABELS} onPick={setColumn} /></label>
      <label>Website, if there is one<input name="liveUrl" type="url" placeholder="https://" /></label>
      <label>Code, if it is open<input name="repoUrl" type="url" placeholder="https://" /></label>
      {pin.isError && <p role="alert" className="said-error form-wide">{(pin.error as Error).message || "That did not save. Try again."}</p>}
      <button type="submit" disabled={pin.isPending} className="sun-button">{pin.isPending ? "Pinning…" : "Pin it"}</button>
    </form>
  );
}
