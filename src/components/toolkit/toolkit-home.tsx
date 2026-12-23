"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { AppWindow, ArrowUp, Bot, CheckCircle2, ExternalLink, Github, MessageSquare, Plus, Search, Sparkles } from "lucide-react";
import { RetroBox } from "@/components/world/primitives";
import { useActAsMe } from "@/components/toolkit/use-act";
import { SHELVES, TOOLKIT, isChecked, type Shelf } from "@/lib/toolkit/core";
import type { ToolView, ToolkitPayload } from "@/lib/toolkit/types";
import { ToolTalkPanel } from "@/components/toolkit/tool-talk";
import { DockDialog } from "@/components/toolkit/dock-dialog";
import { AgentPanel } from "@/components/toolkit/agent-panel";
import { cn } from "@/lib/utils";

async function post<T>(url: string): Promise<T> {
  const res = await fetch(url, { method: "POST", credentials: "same-origin" });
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

/**
 * The homepage. Three things on one screen: find a reference, plug in your
 * agent, add a find and get rewarded. Everything else stays out of the way.
 */
export function ToolkitHome() {
  const { data, isLoading, error } = useToolkit();
  const qc = useQueryClient();
  const act = useActAsMe();
  const [shelf, setShelf] = useState<Shelf | "all">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [dock, setDock] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const agentRef = useRef<HTMLDivElement>(null);

  // The site-wide search box sends people to /?search=…
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("search");
    if (s) setQ(s);
  }, []);

  const tools = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (data?.tools ?? [])
      .filter((t) => (shelf === "all" || t.shelf === shelf) && words.every((w) => `${t.name} ${t.summary} ${t.tags.join(" ")} ${t.kind}`.toLowerCase().includes(w)))
      .sort((a, b) => b.score - a.score);
  }, [data, shelf, q]);

  const sample = !!data?.sample;

  function patch(slug: string, change: Partial<ToolView>) {
    qc.setQueryData<ToolkitPayload>(["toolkit"], (old) => (old ? { ...old, tools: old.tools.map((t) => (t.slug === slug ? { ...t, ...change } : t)) } : old));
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
    if (!sample) fetch(`/api/tools/${t.slug}/use`, { method: "POST", credentials: "same-origin", keepalive: true }).catch(() => {});
  }

  return (
    <div className="w-full max-w-screen-xl mx-auto relative z-10 mb-8 space-y-4">
      {/* Find */}
      <div className="retro-box overflow-hidden shadow-sm">
        <div className="retro-profile-cover p-5 sm:p-7 text-white">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight drop-shadow-sm">Find what works for your agent</h1>
          <p className="text-sm sm:text-base text-white/90 mt-1 max-w-2xl">
            Repos and apps for agents and onchain work, ranked by what people and their agents actually use.
          </p>
          <label className="relative block mt-4 max-w-2xl">
            <Search className="h-5 w-5 absolute left-3 top-3 text-zinc-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="What do you need? e.g. agent wallet, MCP server, tokenize"
              aria-label="Search the toolkit"
              className="w-full h-11 pl-10 pr-3 rounded-md bg-white text-zinc-900 placeholder:text-zinc-500 text-base shadow-inner border border-[#35617d]"
            />
          </label>
          <div className="flex flex-wrap gap-2 mt-4">
            <button onClick={() => setDock(true)} className="retro-btn retro-btn-green h-9 px-4 text-sm gap-1.5">
              <Plus className="h-4 w-4" /> Add a find
            </button>
            <button onClick={() => agentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })} className="retro-btn-secondary px-4 text-sm text-zinc-800 gap-1.5">
              <Bot className="h-4 w-4" /> Plug in your agent
            </button>
          </div>
        </div>
      </div>

      {sample && (
        <p className="text-xs text-muted-foreground px-1">Sample data: this build has no database, so the counts and comments are made up. The links are real.</p>
      )}
      {note && (
        <div role="status" className="text-sm rounded-md bg-[#FFF7E0] dark:bg-amber-950/40 border border-[#FFBF00]/60 px-3 py-2 flex justify-between gap-3">
          <span>{note}</span>
          <button onClick={() => setNote(null)} className="text-muted-foreground underline">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
        {/* The list */}
        <RetroBox
          title={q ? `Results for "${q}"` : "Most useful this week"}
          icon={<Sparkles />}
          contentClassName="p-0"
          actions={
            <div className="flex gap-1 flex-wrap justify-end">
              {(["all", ...Object.keys(SHELVES)] as (Shelf | "all")[]).map((s) => (
                <button key={s} onClick={() => setShelf(s)} aria-pressed={shelf === s} className={cn("h-7 px-2.5 rounded text-xs font-semibold", shelf === s ? "bg-[#2689BF] text-white" : "text-muted-foreground hover:text-foreground")}>
                  {s === "all" ? "All" : SHELVES[s]}
                </button>
              ))}
            </div>
          }
        >
          {isLoading && <div className="p-6 text-sm text-muted-foreground">Loading the toolkit…</div>}
          {error && <div className="p-6 text-sm text-[#D9383A]">The toolkit did not load. Refresh to try again.</div>}
          {!isLoading && !error && tools.length === 0 && (
            <div className="p-6 text-sm text-muted-foreground">
              Nothing matches yet. If you know a good one, <button onClick={() => setDock(true)} className="underline text-[#2689BF]">add it</button> and earn when others use it.
            </div>
          )}
          <ol>
            {tools.map((t, i) => (
              <li key={t.slug} className={cn("border-b border-[#EFEFEF] dark:border-zinc-800/70 last:border-0", open === t.slug && "bg-[#F3F8FC] dark:bg-zinc-800/40")}>
                <div className="grid grid-cols-[24px_minmax(0,1fr)_56px] sm:grid-cols-[24px_minmax(0,1fr)_56px_84px] gap-3 px-4 py-3 items-center">
                  <span className="text-sm font-bold text-muted-foreground tabular-nums">{i + 1}</span>
                  <button onClick={() => setOpen(open === t.slug ? null : t.slug)} aria-expanded={open === t.slug} className="text-left min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {t.kind === "repo" ? <Github className="h-3.5 w-3.5 text-muted-foreground" /> : <AppWindow className="h-3.5 w-3.5 text-muted-foreground" />}
                      <span className="font-semibold">{t.name}</span>
                      {isChecked(t.checks) && <CheckCircle2 className="h-3.5 w-3.5 text-[#47a601] dark:text-[#8ae446]" aria-label="Checked by people" />}
                      {t.avalanche && <span className="text-[10px] px-1.5 rounded bg-[#E84142]/10 text-[#E84142]">Avalanche</span>}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2 sm:line-clamp-1">{t.summary}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {t.uses7d} opens this week · {t.agentReports} {t.agentReports === 1 ? "agent says" : "agents say"} it helped
                      {t.comments > 0 && <> · <MessageSquare className="inline h-3 w-3 -mt-0.5" /> {t.comments}</>}
                    </p>
                  </button>
                  <button onClick={() => upvote(t)} disabled={t.mine} aria-pressed={t.voted} aria-label={`Upvote ${t.name}, ${t.upvotes} votes`} title={t.mine ? "Your own find" : "Upvote"} className={cn("h-12 w-14 rounded border flex flex-col items-center justify-center text-sm font-bold tabular-nums", t.voted ? "bg-[#4f8aae] border-[#35617d] text-white" : "border-[#C8C8C8] dark:border-zinc-700 hover:border-[#4f8aae]", t.mine && "opacity-50 cursor-default")}>
                    <ArrowUp className="h-4 w-4" />{t.upvotes}
                  </button>
                  <a href={t.url} target="_blank" rel="noopener noreferrer" onClick={() => use(t)} className="hidden sm:inline-flex retro-btn-blue text-sm">
                    Open <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                {open === t.slug && <ToolTalkPanel tool={t} sample={sample} onUse={() => use(t)} onChecked={(checks) => patch(t.slug, { checks, checkedByMe: true })} onNote={setNote} />}
              </li>
            ))}
          </ol>
        </RetroBox>

        <div className="space-y-4 lg:sticky lg:top-4">
          {/* Plug in */}
          <div ref={agentRef} className="scroll-mt-4">
            <AgentPanel sample={sample} />
          </div>

          {/* Get rewarded */}
          <RetroBox title="Get rewarded for good finds" icon={<CheckCircle2 />}>
            <ul className="text-sm space-y-1.5">
              <li><b className="text-[#47a601] dark:text-[#8ae446]">+{TOOLKIT.pointsDockChecked}</b> when {TOOLKIT.checksToCount} people say your find works</li>
              <li><b className="text-[#47a601] dark:text-[#8ae446]">+{TOOLKIT.pointsAgentReport}</b> each time another wallet&apos;s agent says it helped</li>
              <li><b className="text-[#47a601] dark:text-[#8ae446]">+{TOOLKIT.pointsCheck}</b> when you check someone else&apos;s find</li>
            </ul>
            <p className="text-xs text-muted-foreground mt-2">Points only, no tokens or cash. Upvotes earn nothing, and your own agent can&apos;t earn for your own find.</p>
          </RetroBox>

          {/* Talk */}
          <RetroBox title="What people are saying" icon={<MessageSquare />} contentClassName="p-0">
            {(data?.talk ?? []).length === 0 && !isLoading && <div className="p-4 text-sm text-muted-foreground">No comments yet.</div>}
            <ul className="divide-y divide-[#EFEFEF] dark:divide-zinc-800 max-h-[40vh] overflow-auto">
              {(data?.talk ?? []).slice(0, 8).map((m) => (
                <li key={m.id}>
                  <button onClick={() => { setOpen(m.toolSlug); setShelf("all"); setQ(""); }} className="w-full text-left px-4 py-2.5 hover:bg-[#F3F8FC] dark:hover:bg-zinc-800/40">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#2689BF]">{m.toolName}</span>
                      <span className="text-[11px] text-muted-foreground shrink-0">{formatDistanceToNowStrict(new Date(m.createdAt))} ago</span>
                    </div>
                    <p className="text-sm line-clamp-2">{m.comment}</p>
                  </button>
                </li>
              ))}
            </ul>
          </RetroBox>
        </div>
      </div>

      <DockDialog open={dock} onOpenChange={setDock} sample={sample} existing={data?.tools ?? []} onDocked={(slug) => { qc.invalidateQueries({ queryKey: ["toolkit"] }); setOpen(slug); }} />
    </div>
  );
}
