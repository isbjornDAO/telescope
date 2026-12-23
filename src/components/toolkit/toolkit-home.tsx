"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { ArrowUp, Bot, CheckCircle2, ExternalLink, Github, MessageSquare, Plus, Search, Telescope, TrendingDown, TrendingUp, AppWindow } from "lucide-react";
import { RetroBox } from "@/components/world/primitives";
import { useActAsMe } from "@/components/toolkit/use-act";
import { SHELVES, TOOLKIT, isChecked, trend, type Shelf } from "@/lib/toolkit/core";
import type { ToolView, ToolkitPayload } from "@/lib/toolkit/types";
import { ToolTalkPanel } from "@/components/toolkit/tool-talk";
import { DockDialog } from "@/components/toolkit/dock-dialog";
import { cn } from "@/lib/utils";

type Sort = "value" | "used" | "new" | "needs";
const SORTS: Record<Sort, string> = { value: "Most valuable", used: "Most used", new: "Newest", needs: "Needs checks" };

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export function useToolkit() {
  return useQuery<ToolkitPayload>({
    queryKey: ["toolkit"],
    queryFn: async () => {
      const res = await fetch("/api/tools", { cache: "no-store", credentials: "same-origin" });
      if (!res.ok) throw new Error("Could not load the toolkit");
      return res.json();
    },
    refetchInterval: 60_000,
  });
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="px-4 py-3">
      <div className="text-2xl font-bold tabular-nums leading-none">{value}</div>
      <div className="text-xs text-muted-foreground mt-1">{label}</div>
    </div>
  );
}

function Trend({ t }: { t: ToolView }) {
  const pct = trend(t.uses7d, t.usesPrev7d);
  if (pct === null) return <span className="text-[11px] text-[#2689BF]">new</span>;
  if (pct === 0) return null;
  const up = pct > 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[11px] tabular-nums", up ? "text-[#47a601] dark:text-[#8ae446]" : "text-[#D9383A]")}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {Math.abs(pct)}%
    </span>
  );
}

/** Plug an agent into the toolkit. Read-only for now. */
function AgentBox() {
  const [origin, setOrigin] = useState("https://telescope.wtf");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/api/mcp`;
  const cmd = `claude mcp add telescope --transport http ${url}`;
  return (
    <RetroBox title="Connect your agent" icon={<Bot />}>
      <div className="flex flex-col md:flex-row md:items-center gap-3 text-sm">
        <p className="flex-1">Your agent can search this toolkit over MCP and pull up any tool with its comments. When an agent opens a tool, it counts toward that tool&apos;s rank.</p>
        <div className="flex items-center gap-2 min-w-0">
          <code className="px-2 py-1.5 rounded bg-zinc-100 dark:bg-zinc-800 text-xs break-all">{cmd}</code>
          <button onClick={() => navigator.clipboard?.writeText(cmd).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {})} className="h-8 px-3 rounded-md border border-[#C8C8C8] dark:border-zinc-700 text-xs font-semibold shrink-0">
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </RetroBox>
  );
}

export function ToolkitHome() {
  const { data, isLoading, error } = useToolkit();
  const qc = useQueryClient();
  const act = useActAsMe();
  const [shelf, setShelf] = useState<Shelf | "all">("all");
  const [avax, setAvax] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("value");
  const [open, setOpen] = useState<string | null>(null);
  const [dock, setDock] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // The site-wide search box sends people to /?search=…
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("search");
    if (s) setQ(s);
  }, []);

  const tools = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = (data?.tools ?? []).filter(
      (t) =>
        (shelf === "all" || t.shelf === shelf) &&
        (!avax || t.avalanche) &&
        (!query || `${t.name} ${t.summary} ${t.tags.join(" ")} ${t.kind}`.toLowerCase().includes(query))
    );
    const by: Record<Sort, (a: ToolView, b: ToolView) => number> = {
      value: (a, b) => b.score - a.score,
      used: (a, b) => b.uses7d - a.uses7d,
      new: (a, b) => b.createdAt.localeCompare(a.createdAt),
      needs: (a, b) => Number(isChecked(a.checks)) - Number(isChecked(b.checks)) || b.createdAt.localeCompare(a.createdAt),
    };
    return list.sort(by[sort]);
  }, [data, shelf, avax, q, sort]);

  const sample = !!data?.sample;

  function patch(slug: string, change: Partial<ToolView>) {
    qc.setQueryData<ToolkitPayload>(["toolkit"], (old) =>
      old ? { ...old, tools: old.tools.map((t) => (t.slug === slug ? { ...t, ...change } : t)) } : old
    );
  }

  async function upvote(t: ToolView) {
    if (sample) return setNote("This preview has no database, so votes are not saved.");
    try {
      if (!(await act())) return;
      const r = await post<{ voted: boolean; upvotes: number }>(`/api/tools/${t.slug}/vote`);
      patch(t.slug, { voted: r.voted, upvotes: r.upvotes });
    } catch (e) {
      setNote((e as Error).message);
    }
  }

  function use(t: ToolView) {
    // Count the open without holding up the new tab.
    if (!sample) fetch(`/api/tools/${t.slug}/use`, { method: "POST", credentials: "same-origin", keepalive: true }).catch(() => {});
  }

  return (
    <div className="w-full max-w-screen-xl mx-auto relative z-10 mb-8 space-y-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Telescope className="h-7 w-7 text-[#2689BF]" /> Toolkit
          </h1>
          <p className="text-sm text-muted-foreground mt-1">The apps and repos people here use most this week, and what they say about them.</p>
        </div>
        <button onClick={() => setDock(true)} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-md bg-[#2689BF] text-white font-semibold text-sm hover:bg-[#1f76a6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2689BF]">
          <Plus className="h-4 w-4" /> Dock a tool
        </button>
      </div>

      {sample && (
        <div className="text-xs rounded-md border border-dashed border-[#C8C8C8] dark:border-zinc-700 px-3 py-2 text-muted-foreground">
          Sample data: this build has no database, so the counts and comments below are made up. The links are real.
        </div>
      )}

      <div className="retro-box grid grid-cols-2 md:grid-cols-4 divide-x divide-[#C8C8C8] dark:divide-zinc-800">
        <Stat value={data?.totals.tools ?? "–"} label="Tools in the kit" />
        <Stat value={data?.totals.uses7d ?? "–"} label="Opens this week" />
        <Stat value={data?.totals.checked ?? "–"} label={`Checked by ${TOOLKIT.checksToCount}+ people`} />
        <Stat value={data?.totals.talk24h ?? "–"} label="Comments today" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["all", ...Object.keys(SHELVES)] as (Shelf | "all")[]).map((s) => (
          <button key={s} onClick={() => setShelf(s)} aria-pressed={shelf === s} className={cn("h-8 px-3 rounded-full text-sm font-medium border", shelf === s ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white" : "border-[#C8C8C8] dark:border-zinc-700 text-muted-foreground")}>
            {s === "all" ? "All" : SHELVES[s]}
          </button>
        ))}
        <button onClick={() => setAvax(!avax)} aria-pressed={avax} className={cn("h-8 px-3 rounded-full text-sm font-medium border", avax ? "bg-[#E84142] text-white border-[#E84142]" : "border-[#C8C8C8] dark:border-zinc-700 text-muted-foreground")}>
          Avalanche-native
        </button>
        <label className="relative ml-auto flex-1 min-w-[180px] max-w-xs">
          <Search className="h-4 w-4 absolute left-2.5 top-2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tools" aria-label="Search tools" className="w-full h-8 pl-8 pr-3 rounded-full border border-[#C8C8C8] dark:border-zinc-700 bg-transparent text-base md:text-sm" />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className="h-8 px-2 rounded-full border border-[#C8C8C8] dark:border-zinc-700 bg-transparent text-sm">
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {note && (
        <div role="status" className="text-sm rounded-md bg-[#FFF7E0] dark:bg-amber-950/40 border border-[#FFBF00]/60 px-3 py-2 flex justify-between gap-3">
          <span>{note}</span>
          <button onClick={() => setNote(null)} className="text-muted-foreground underline">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
        <RetroBox title={SORTS[sort]} icon={<TrendingUp />} actions={<span className="text-xs text-muted-foreground">{tools.length} tools</span>} contentClassName="p-0">
          <div className="hidden sm:grid grid-cols-[28px_minmax(0,1fr)_72px_56px_64px_76px] gap-3 px-4 py-2 text-[11px] text-muted-foreground border-b border-[#E5E5E5] dark:border-zinc-800">
            <span>#</span><span>Tool</span><span className="text-right">Opens 7d</span><span className="text-right">Checks</span><span className="text-center">Votes</span><span />
          </div>
          {isLoading && <div className="p-6 text-sm text-muted-foreground">Loading the toolkit…</div>}
          {error && <div className="p-6 text-sm text-[#D9383A]">The toolkit did not load. Refresh to try again.</div>}
          {!isLoading && !error && tools.length === 0 && (
            <div className="p-6 text-sm text-muted-foreground">Nothing on this shelf yet. Dock the first tool.</div>
          )}
          <ol>
            {tools.map((t, i) => (
              <li key={t.slug} className={cn("border-b border-[#EFEFEF] dark:border-zinc-800/70 last:border-0", open === t.slug && "bg-[#F3F8FC] dark:bg-zinc-800/40")}>
                <div className="grid grid-cols-[28px_minmax(0,1fr)_64px] sm:grid-cols-[28px_minmax(0,1fr)_72px_56px_64px_76px] gap-3 px-4 py-3 items-center">
                  <span className="text-sm font-bold text-muted-foreground tabular-nums">{i + 1}</span>
                  <button onClick={() => setOpen(open === t.slug ? null : t.slug)} aria-expanded={open === t.slug} className="text-left min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {t.kind === "repo" ? <Github className="h-3.5 w-3.5 text-muted-foreground" /> : <AppWindow className="h-3.5 w-3.5 text-muted-foreground" />}
                      <span className="font-semibold">{t.name}</span>
                      {t.avalanche && <span className="text-[10px] px-1.5 rounded bg-[#E84142]/10 text-[#E84142]">Avalanche</span>}
                      {!isChecked(t.checks) && <span className="text-[10px] px-1.5 rounded border border-dashed border-[#C8C8C8] dark:border-zinc-600 text-muted-foreground">needs checks</span>}
                      {t.comments > 0 && <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground"><MessageSquare className="h-3 w-3" />{t.comments}</span>}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2 sm:line-clamp-1">{t.summary}</p>
                    <div className="flex gap-1 mt-1 flex-wrap">
                      <span className="text-[11px] text-[#2689BF]">{SHELVES[t.shelf]}</span>
                      {t.tags.map((g) => <span key={g} className="text-[11px] text-muted-foreground">· {g}</span>)}
                      <span className="sm:hidden text-[11px] text-muted-foreground">· {t.uses7d} opens · {t.checks} checks</span>
                    </div>
                  </button>
                  <div className="hidden sm:flex flex-col items-end">
                    <span className="font-semibold tabular-nums">{t.uses7d}</span>
                    <Trend t={t} />
                  </div>
                  <span className={cn("hidden sm:flex items-center justify-end gap-1 tabular-nums text-sm", isChecked(t.checks) ? "text-[#47a601] dark:text-[#8ae446]" : "text-muted-foreground")}>
                    {isChecked(t.checks) && <CheckCircle2 className="h-3.5 w-3.5" />}{t.checks}
                  </span>
                  <button onClick={() => upvote(t)} disabled={t.mine} aria-pressed={t.voted} aria-label={`Upvote ${t.name}, ${t.upvotes} votes`} title={t.mine ? "Your own find" : "Upvote"} className={cn("h-12 w-14 sm:w-full rounded-md border flex flex-col items-center justify-center text-sm font-bold tabular-nums justify-self-end", t.voted ? "bg-[#2689BF] border-[#2689BF] text-white" : "border-[#C8C8C8] dark:border-zinc-700 hover:border-[#2689BF]", t.mine && "opacity-50 cursor-default")}>
                    <ArrowUp className="h-4 w-4" />{t.upvotes}
                  </button>
                  <a href={t.url} target="_blank" rel="noopener noreferrer" onClick={() => use(t)} className="hidden sm:inline-flex h-9 items-center justify-center gap-1 rounded-md bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 text-sm font-semibold">
                    Open <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                {open === t.slug && (
                  <ToolTalkPanel tool={t} sample={sample} onUse={() => use(t)} onChecked={(checks) => patch(t.slug, { checks, checkedByMe: true })} onNote={setNote} />
                )}
              </li>
            ))}
          </ol>
        </RetroBox>

        <RetroBox title="Live conversation" icon={<MessageSquare />} contentClassName="p-0" className="lg:sticky lg:top-4">
          {(data?.talk ?? []).length === 0 && !isLoading && (
            <div className="p-4 text-sm text-muted-foreground">No comments yet. Open a tool and say what it did for you.</div>
          )}
          <ul className="divide-y divide-[#EFEFEF] dark:divide-zinc-800 max-h-[70vh] overflow-auto">
            {(data?.talk ?? []).map((m) => (
              <li key={m.id}>
                <button onClick={() => { setOpen(m.toolSlug); setShelf("all"); setQ(""); }} className="w-full text-left px-4 py-3 hover:bg-[#F3F8FC] dark:hover:bg-zinc-800/40">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-[#2689BF]">{m.toolName}</span>
                    <span className="text-[11px] text-muted-foreground shrink-0">{formatDistanceToNowStrict(new Date(m.createdAt))} ago</span>
                  </div>
                  <p className="text-sm line-clamp-3">{m.comment}</p>
                  <span className="text-[11px] text-muted-foreground">{m.author}</span>
                </button>
              </li>
            ))}
          </ul>
        </RetroBox>
      </div>

      <AgentBox />

      <RetroBox title="How points work" icon={<CheckCircle2 />}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <p><b className="text-[#47a601] dark:text-[#8ae446]">+{TOOLKIT.pointsDockChecked}</b> when a tool you docked is checked by {TOOLKIT.checksToCount} other people.</p>
          <p><b className="text-[#47a601] dark:text-[#8ae446]">+{TOOLKIT.pointsCheck}</b> when you check someone else&apos;s tool works (up to {TOOLKIT.checkPointsPerDay} a day).</p>
          <p><b className="text-muted-foreground">0</b> for upvotes, so there is nothing to farm. Points are reputation only: no tokens, no cash, no paid boosts.</p>
        </div>
      </RetroBox>

      <DockDialog open={dock} onOpenChange={setDock} sample={sample} existing={data?.tools ?? []} onDocked={(slug) => { qc.invalidateQueries({ queryKey: ["toolkit"] }); setOpen(slug); }} />
    </div>
  );
}
