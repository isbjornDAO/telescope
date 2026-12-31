"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { EmojiButton } from "@/components/community/emoji";
import { useWorldMutation, worldFetch } from "@/hooks/use-world";
import { BUILDER_COLUMNS, BUILDER_KINDS, BUILDER_TOPICS, COLUMN_LABELS, KIND_LABELS, TOPIC_LABELS, type BoardProject } from "@/lib/world/builder-board";

export const PROJECTS_URL = "/api/world/builder-projects";

/** List a project, or change one of yours. */
export function ProjectForm({ project, name, onDone }: { project?: BoardProject; /** What they already called it. */ name?: string; onDone: (saved: BoardProject) => void }) {
  const [emoji, setEmoji] = useState(project?.emoji ?? "");
  const save = useWorldMutation(async (body: Record<string, unknown>) => {
    onDone(await worldFetch<BoardProject>(project ? `${PROJECTS_URL}/${project.id}` : PROJECTS_URL, { method: project ? "PATCH" : "POST", body }));
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const said = ["title", "summary", "kind", "topic", "column", "liveUrl", "repoUrl", "videoUrl"].map((name) => [name, text(name)]);
    save.mutate({ ...Object.fromEntries(said), emoji, ...(!project && { tell: form.get("tell") === "on" }) });
  };

  return (
    <form className="form form-bare" onSubmit={submit}>
      <div className="form-wide form-name">
        <span className="form-emoji">
          {emoji && <span aria-hidden="true">{emoji}</span>}
          <EmojiButton label={emoji ? "Change its emoji" : "Pick an emoji for it"} onPick={setEmoji} />
        </span>
        <label>Name<input name="title" required minLength={2} maxLength={120} defaultValue={project?.title ?? name} /></label>
      </div>
      <label className="form-wide">What does it do for the climate?<textarea name="summary" required minLength={10} maxLength={800} rows={3} defaultValue={project?.summary} /></label>
      <fieldset className="form-wide choices">
        <legend>What kind?</legend>
        {BUILDER_KINDS.map((k) => (
          <label key={k}><input type="radio" name="kind" value={k} required defaultChecked={(project?.kind ?? "software") === k} /><span>{KIND_LABELS[k]}</span></label>
        ))}
      </fieldset>
      <label>Category<select name="topic" defaultValue={project?.topic ?? "energy"}>{BUILDER_TOPICS.map((t) => <option key={t} value={t}>{TOPIC_LABELS[t]}</option>)}</select></label>
      <label>How far along?<select name="column" defaultValue={project?.column ?? "EXPLORING"}>{BUILDER_COLUMNS.map((c) => <option key={c} value={c}>{COLUMN_LABELS[c]}</option>)}</select></label>
      <label className="form-wide">Video, if there is one<input name="videoUrl" type="url" placeholder="YouTube, Vimeo, Twitch or a post on X" defaultValue={project?.videoUrl ?? ""} /></label>
      <label>Website<input name="liveUrl" type="url" placeholder="https://" defaultValue={project?.liveUrl ?? ""} /></label>
      <label>Code or designs<input name="repoUrl" type="url" placeholder="https://" defaultValue={project?.repoUrl ?? ""} /></label>
      {!project && <label className="form-wide form-check"><input type="checkbox" name="tell" defaultChecked /> Also post it in Community under my name</label>}
      {save.isError && <p role="alert" className="said-error form-wide">{(save.error as Error).message || "That did not save. Try again."}</p>}
      <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : project ? "Save" : "List it"}</Button>
    </form>
  );
}
