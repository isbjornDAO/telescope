"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SHELVES, TOOLKIT, parseToolUrl, validateDock, type Shelf } from "@/lib/toolkit/core";
import type { ToolView } from "@/lib/toolkit/types";
import { useActAsMe } from "@/components/toolkit/use-act";
import { cn } from "@/lib/utils";

const field = "w-full h-10 px-3 rounded-md border border-[#C8C8C8] dark:border-zinc-700 bg-transparent text-base md:text-sm";

/** Paste a link, say what it helps with, pick a shelf. That is the whole form. */
export function DockDialog({ open, onOpenChange, sample, existing, onDocked }: { open: boolean; onOpenChange: (o: boolean) => void; sample: boolean; existing: ToolView[]; onDocked: (slug: string) => void }) {
  const act = useActAsMe();
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [summary, setSummary] = useState("");
  const [shelf, setShelf] = useState<Shelf>("agents");
  const [tags, setTags] = useState("");
  const [avalanche, setAvalanche] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const parsed = parseToolUrl(url);
  const dup = parsed ? existing.find((t) => parseToolUrl(t.url)?.key === parsed.key) : undefined;

  function onUrl(v: string) {
    setUrl(v);
    setError(null);
    const p = parseToolUrl(v);
    if (p && !nameTouched) setName(p.suggestedName);
  }

  function reset() {
    setUrl(""); setName(""); setNameTouched(false); setSummary(""); setTags(""); setAvalanche(false); setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (dup) return setError(`${dup.name} is already in the toolkit. Upvote it instead.`);
    const check = validateDock({ url, name, summary, shelf, tags, avalanche });
    if (!check.ok) return setError(check.error);
    if (sample) return setError("Docking is off on this preview: it has no database.");
    setBusy(true);
    try {
      if (!(await act())) return;
      const r = await fetch("/api/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ url, name, summary, shelf, tags, avalanche }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Docking failed");
      reset();
      onOpenChange(false);
      onDocked(d.slug);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a find</DialogTitle>
          <DialogDescription>Paste a GitHub repo or an app link. You earn {TOOLKIT.pointsDockChecked} points when {TOOLKIT.checksToCount} people say it works, and a point each time another wallet&apos;s agent says it helped.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label htmlFor="dock-url" className="text-sm font-medium">Link</label>
            <input id="dock-url" type="url" required value={url} onChange={(e) => onUrl(e.target.value)} placeholder="https://github.com/owner/repo" className={field} />
            <p className="text-xs text-muted-foreground mt-1">
              {parsed ? (parsed.repo ? `Docks as a GitHub repo: ${parsed.repo}` : `Docks as an app: ${new URL(parsed.href).hostname}`) : "GitHub links dock as repos. Anything else docks as an app."}
            </p>
            {dup && <p className="text-xs text-[#D9383A] mt-1">{dup.name} is already in the toolkit. Upvote it instead.</p>}
          </div>
          <div>
            <label htmlFor="dock-name" className="text-sm font-medium">Name</label>
            <input id="dock-name" required maxLength={TOOLKIT.maxName} value={name} onChange={(e) => { setName(e.target.value); setNameTouched(true); }} className={field} />
          </div>
          <div>
            <label htmlFor="dock-summary" className="text-sm font-medium">What it helps you do</label>
            <input id="dock-summary" required maxLength={TOOLKIT.maxSummary} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="One line, plain words" className={field} />
          </div>
          <fieldset>
            <legend className="text-sm font-medium mb-1">Shelf</legend>
            <div className="flex gap-2 flex-wrap">
              {(Object.keys(SHELVES) as Shelf[]).map((s) => (
                <button type="button" key={s} onClick={() => setShelf(s)} aria-pressed={shelf === s} className={cn("h-9 px-3 rounded-full text-sm border", shelf === s ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900" : "border-[#C8C8C8] dark:border-zinc-700 text-muted-foreground")}>
                  {SHELVES[s]}
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="dock-tags" className="text-sm font-medium">Tags</label>
            <input id="dock-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Up to 3, e.g. wallets, data, security" className={field} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={avalanche} onChange={(e) => setAvalanche(e.target.checked)} className="h-4 w-4" /> Built for Avalanche
          </label>
          {error && <p role="alert" className="text-sm text-[#D9383A]">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => onOpenChange(false)} className="h-10 px-4 rounded-md border border-[#C8C8C8] dark:border-zinc-700 text-sm">Cancel</button>
            <button disabled={busy} className="retro-btn retro-btn-green h-10 px-4 text-sm gap-1.5">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Add it
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
