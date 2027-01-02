"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { EmojiButton } from "@/components/community/emoji";
import { useWorldMutation, worldFetch } from "@/hooks/use-world";
import { COUNTRIES } from "@/lib/countries";
import { BUILDER_COLUMNS, BUILDER_KINDS, BUILDER_TOPICS, COLUMN_LABELS, KIND_LABELS, TOPIC_LABELS, type BoardProject } from "@/lib/world/builder-board";

export const PROJECTS_URL = "/api/world/builder-projects";
const FIELDS = ["title", "summary", "kind", "topic", "country", "column", "liveUrl", "repoUrl", "videoUrl", "emoji"] as const;
export type Draft = Partial<Record<(typeof FIELDS)[number], string>>;

/** "example.com" is a web address too. */
const withHttps = (said: string) => (said && !/^[a-z][a-z\d+.-]*:/i.test(said) ? `https://${said}` : said);

interface Props {
  project?: BoardProject;
  /** The country they were looking at. */
  country?: string;
  /** Hears what is in the form so far. */
  onDraft?: (draft: Draft) => void;
  onDone: (saved: BoardProject) => void | Promise<void>;
}

/** List a project, or change one of yours. What you typed stays until it is saved, so a stray tap outside costs nothing. */
export function ProjectForm({ project, country, onDraft, onDone }: Props) {
  const key = `telescope-draft-project-${project?.id ?? "new"}`;
  const [was] = useState((): Draft => {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? "{}");
    } catch {
      return {};
    }
  });
  const form = useRef<HTMLFormElement>(null);
  const [emoji, setEmoji] = useState(was.emoji ?? project?.emoji ?? "");
  const read = (from: HTMLFormElement): Draft => {
    const data = new FormData(from);
    return Object.fromEntries(FIELDS.map((field) => [field, String(data.get(field) ?? "").trim()]));
  };
  useEffect(() => {
    if (form.current) onDraft?.(read(form.current));
    // Only what it opens with. After that every change says so itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const keep = (draft: Draft | null) => {
    if (draft) onDraft?.(draft);
    try {
      if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
      else sessionStorage.removeItem(key);
    } catch {
      // Private windows can refuse storage. The words are still in the form.
    }
  };
  const save = useWorldMutation(async (body: Record<string, unknown>) => {
    const saved = await worldFetch<BoardProject>(project ? `${PROJECTS_URL}/${project.id}` : PROJECTS_URL, { method: project ? "PATCH" : "POST", body });
    keep(null);
    await onDone(saved);
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const said = read(e.currentTarget);
    const links = { liveUrl: withHttps(said.liveUrl ?? ""), repoUrl: withHttps(said.repoUrl ?? ""), videoUrl: withHttps(said.videoUrl ?? "") };
    save.mutate({ ...said, ...links, ...(!project && { tell: new FormData(e.currentTarget).get("tell") === "on" }) });
  };

  return (
    <form ref={form} className="form form-bare" onSubmit={submit} onChange={(e) => keep(read(e.currentTarget))}>
      <input type="hidden" name="emoji" value={emoji} />
      <div className="form-wide form-name">
        <span className="form-emoji">
          {emoji && <span aria-hidden="true">{emoji}</span>}
          <EmojiButton
            label={emoji ? "Change its emoji" : "Pick an emoji for it"}
            onPick={(picked) => {
              setEmoji(picked);
              if (form.current) keep({ ...read(form.current), emoji: picked });
            }}
          />
        </span>
        <label>Name<input name="title" required minLength={2} maxLength={120} defaultValue={was.title ?? project?.title} /></label>
      </div>
      <label className="form-wide">What does it do for the climate?<textarea name="summary" required minLength={10} maxLength={800} rows={3} defaultValue={was.summary ?? project?.summary} /></label>
      <fieldset className="form-wide choices">
        <legend>What kind?</legend>
        {BUILDER_KINDS.map((k) => (
          <label key={k}><input type="radio" name="kind" value={k} required defaultChecked={(was.kind || project?.kind || "software") === k} /><span>{KIND_LABELS[k]}</span></label>
        ))}
      </fieldset>
      <label>Category<select name="topic" defaultValue={was.topic ?? project?.topic ?? "energy"}>{BUILDER_TOPICS.filter((t) => t !== "other" || project?.topic === "other").map((t) => <option key={t} value={t}>{TOPIC_LABELS[t]}</option>)}</select></label>
      <label>
        Country
        <select name="country" defaultValue={was.country ?? project?.country ?? country ?? ""}>
          <option value="">No single country</option>
          {Object.keys(COUNTRIES).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <label>How far along?<select name="column" defaultValue={was.column ?? project?.column ?? "EXPLORING"}>{BUILDER_COLUMNS.map((c) => <option key={c} value={c}>{COLUMN_LABELS[c]}</option>)}</select></label>
      <label>Video<input name="videoUrl" inputMode="url" placeholder="YouTube, Vimeo or X" defaultValue={was.videoUrl ?? project?.videoUrl ?? ""} /></label>
      <label>Website<input name="liveUrl" inputMode="url" placeholder="example.com" defaultValue={was.liveUrl ?? project?.liveUrl ?? ""} /></label>
      <label>Code or designs<input name="repoUrl" inputMode="url" placeholder="github.com" defaultValue={was.repoUrl ?? project?.repoUrl ?? ""} /></label>
      {!project && <label className="form-wide form-check"><input type="checkbox" name="tell" defaultChecked /> Also post it in Community under my name</label>}
      {save.isError && <p role="alert" className="said-error form-wide">{(save.error as Error).message || "That did not save. Try again."}</p>}
      <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : project ? "Save" : "Register"}</Button>
    </form>
  );
}
