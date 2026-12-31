"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, X } from "lucide-react";
import { ProjectForm, PROJECTS_URL } from "@/components/projects/project-form";
import { CardFace, COLLECTIONS_KEY } from "@/components/shop/collections";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WorldGate } from "@/components/world/world-gate";
import { useDraft } from "@/hooks/use-draft";
import { useActor } from "@/hooks/use-forum";
import { useWorldQuery, worldFetch } from "@/hooks/use-world";
import { LINE_MOST, NAME_MOST, PIECES } from "@/lib/collections";
import { inspectMedia } from "@/lib/storage/media";
import { uploadMedia } from "@/lib/storage/upload-media";
import type { BoardProject } from "@/lib/world/builder-board";

interface Added {
  file: File;
  /** For this page only. */
  url: string;
  name: string;
  /** Where it is kept, once it has been sent. */
  kept?: string;
}
const PICTURES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
/** How many pictures travel at the same time. */
const LANES = 3;

/** A project makes a collection: pictures, a name and a line. Beside it stands its card, just as the shop will show it. */
export function Create() {
  const router = useRouter();
  const queries = useQueryClient();
  const { isConnected, address, ready } = useActor();
  const [name, setName] = useDraft("collection-name");
  const [line, setLine] = useDraft("collection-line");
  const [added, setAdded] = useState<Added[]>([]);
  const [cover, setCover] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data, refetch } = useWorldQuery<{ projects: BoardProject[] }>(["builder-projects"], isConnected ? PROJECTS_URL : null);
  const mine = (data?.projects ?? []).filter((p) => p.owner.address.toLowerCase() === address?.toLowerCase());
  const project = mine.find((p) => p.id === picked) ?? mine[0];

  // The browser lets go of the pictures when the page closes.
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const add = (files: FileList | null) => {
    const good: Added[] = [];
    let problem: string | null = null;
    for (const file of Array.from(files ?? [])) {
      const checked = inspectMedia(file.type, file.size);
      if (!PICTURES.includes(file.type)) problem = "Pictures only: JPG, PNG, WebP, GIF or AVIF.";
      else if (!checked.ok) problem = checked.error;
      else good.push({ file, url: URL.createObjectURL(file), name: "" });
    }
    urls.current.push(...good.map((a) => a.url));
    if (added.length + good.length > PIECES.most) problem = `${PIECES.most} pictures is the most.`;
    setAdded([...added, ...good].slice(0, PIECES.most));
    setError(problem);
  };
  const change = (at: number, to: Partial<Added>) => setAdded((had) => had.map((a, i) => (i === at ? { ...a, ...to } : a)));
  const first = added.find((a) => a.url === cover) ?? added[0];
  const missing = added.length < PIECES.least ? `Add ${PIECES.least} pictures or more.` : !name.trim() ? "Give it a name." : !line.trim() ? "Say in one line what it is." : null;

  async function send() {
    if (sent !== null) return;
    if (missing) return setError(missing);
    setError(null);
    try {
      if (!(await ready())) return;
      if (!project) return setAdding(true);
      setSent(0);
      // Pictures that made it stay there, so a second try sends only the rest.
      const kept = added.map((a) => a.kept);
      const queue = added.map((_, i) => i).filter((i) => !kept[i]);
      setSent(added.length - queue.length);
      const lanes = await Promise.allSettled(
        Array.from({ length: LANES }, async () => {
          for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
            kept[i] = await uploadMedia(added[i].file);
            change(i, { kept: kept[i] });
            setSent((n) => (n ?? 0) + 1);
          }
        })
      );
      for (const lane of lanes) if (lane.status === "rejected") throw lane.reason;
      const { slug } = await worldFetch<{ slug: string }>("/api/shop/collections", {
        method: "POST",
        body: { projectId: project.id, name, line, cover: kept[added.indexOf(first)], pieces: added.map((a, i) => ({ name: a.name.trim() || `#${i + 1}`, picture: kept[i] })) },
      });
      setName("");
      setLine("");
      void queries.invalidateQueries({ queryKey: COLLECTIONS_KEY });
      router.push(`/shop/${slug}`);
    } catch (e) {
      setSent(null);
      setError(e instanceof Error ? e.message : "That did not go through. Try again.");
    }
  }

  return (
    <div className="create">
      <form className="form" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <h1 className="form-wide">Create a collection</h1>
        <Pictures added={added} cover={first?.url} onAdd={add} onChange={change} onCover={setCover} onDrop={(at) => setAdded(added.filter((_, i) => i !== at))} />
        <label className="form-wide">Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MOST} autoComplete="off" /></label>
        <label className="form-wide">What is it, in one line?<input value={line} onChange={(e) => setLine(e.target.value)} maxLength={LINE_MOST} autoComplete="off" /></label>
        {isConnected && data && (
          <div className="form-wide create-project">
            {project && (
              <label>
                Project
                <select value={project.id} onChange={(e) => setPicked(e.target.value)}>{mine.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
              </label>
            )}
            <Button type="button" variant="plain" onClick={() => setAdding(true)}>{project ? "New project" : "Add your project"}</Button>
          </div>
        )}
        {error && <p role="alert" className="said-error form-wide">{error}</p>}
        <div className="form-wide create-send">
          <Button type="submit" disabled={sent !== null}>{sent === null ? "Send it in" : sent < added.length ? `Sending ${sent + 1} of ${added.length}…` : "One moment…"}</Button>
          <small>We look at it before others see it.</small>
        </div>
      </form>

      <aside aria-hidden="true">
        <span className="card">
          <CardFace
            card={{
              slug: "", name: name.trim() || "Your collection", cover: first?.url ?? "", few: added.slice(0, 3).map((a) => a.url), count: added.length, status: "shown",
              by: project ? { name: project.title, topic: project.topic, emoji: project.emoji } : { name: "your project", topic: "other", emoji: "🌍" },
            }}
          />
        </span>
      </aside>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="happening project-window">
          <DialogTitle>Your project</DialogTitle>
          <DialogDescription className="happening-text">A collection belongs to a project. It also shows in Build.</DialogDescription>
          <WorldGate message="Connect to add your project.">
            <ProjectForm onDone={(saved) => { setPicked(saved.id); setAdding(false); void refetch(); }} />
          </WorldGate>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface PicturesProps {
  added: Added[];
  cover?: string;
  onAdd: (files: FileList | null) => void;
  onChange: (at: number, to: Partial<Added>) => void;
  onCover: (url: string) => void;
  onDrop: (at: number) => void;
}

/** The pictures. Tap one to put it on the cover, and name each one under it if you like. */
function Pictures({ added, cover, onAdd, onChange, onCover, onDrop }: PicturesProps) {
  const pick = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const hover = (on: boolean) => (e: DragEvent) => { e.preventDefault(); setOver(on); };
  return (
    <div className="form-wide create-pictures" data-over={over || undefined} onDragOver={hover(true)} onDragLeave={hover(false)} onDrop={(e) => { hover(false)(e); onAdd(e.dataTransfer.files); }}>
      {added.map((a, i) => (
        <div key={a.url} className="create-picture">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <button type="button" aria-pressed={a.url === cover} aria-label={`Picture ${i + 1}: use it as the cover`} onClick={() => onCover(a.url)}><img src={a.url} alt="" />{a.url === cover && <span>Cover</span>}</button>
          <button type="button" className="create-out" aria-label={`Take picture ${i + 1} out`} onClick={() => onDrop(i)}><X aria-hidden="true" /></button>
          <input value={a.name} onChange={(e) => onChange(i, { name: e.target.value })} placeholder={`#${i + 1}`} maxLength={NAME_MOST} aria-label={`Name of picture ${i + 1}`} />
        </div>
      ))}
      {added.length < PIECES.most && (
        <button type="button" className="create-add" data-first={!added.length || undefined} onClick={() => pick.current?.click()}>
          <ImagePlus aria-hidden="true" /> <b>{added.length ? "Add more" : "Add your pictures"}</b>
          {!added.length && <small>{PIECES.least} to {PIECES.most} photos, drawings or stickers</small>}
        </button>
      )}
      <input ref={pick} type="file" hidden multiple accept={PICTURES.join()} onChange={(e) => { onAdd(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
