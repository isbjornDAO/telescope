"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { CheckCircle2, ExternalLink, Loader2, Send } from "lucide-react";
import { TOOLKIT, isChecked } from "@/lib/toolkit/core";
import type { ToolView, ToolkitPayload } from "@/lib/toolkit/types";
import { useActAsMe } from "@/components/toolkit/use-act";
import { cn } from "@/lib/utils";

interface ThreadPost {
  id: string;
  withheld?: true;
  requirement?: string;
  comment?: string;
  createdAt?: string;
  posterId?: string;
  anonymous?: boolean;
  walletAddress?: string | null;
  user?: { username?: string | null; handle?: string | null };
}

function who(p: ThreadPost) {
  if (p.anonymous === false) return p.user?.handle || p.user?.username || (p.walletAddress ? `${p.walletAddress.slice(0, 6)}…${p.walletAddress.slice(-4)}` : "Member");
  return `Anon ${p.posterId ?? ""}`.trim();
}

/** The open row: check it, open it, and the conversation about it, in place. */
export function ToolTalkPanel({ tool, sample, onUse, onChecked, onNote }: { tool: ToolView; sample: boolean; onUse: () => void; onChecked: (checks: number) => void; onNote: (m: string) => void }) {
  const qc = useQueryClient();
  const act = useActAsMe();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"post" | "check" | null>(null);

  const thread = useQuery<{ posts: ThreadPost[] }>({
    queryKey: ["toolkit", "thread", tool.threadId],
    enabled: !!tool.threadId && !sample,
    queryFn: async () => {
      const r = await fetch(`/api/forum/threads/${tool.threadId}`, { cache: "no-store", credentials: "same-origin" });
      if (!r.ok) throw new Error("Could not load comments");
      return r.json();
    },
  });

  const sampleTalk = (qc.getQueryData<ToolkitPayload>(["toolkit"])?.talk ?? []).filter((m) => m.toolSlug === tool.slug);
  const posts: ThreadPost[] = sample
    ? sampleTalk.map((m) => ({ id: m.id, comment: m.comment, createdAt: m.createdAt, posterId: m.author.replace("Anon ", ""), anonymous: true }))
    : thread.data?.posts ?? [];

  async function check() {
    if (sample) return onNote("This preview has no database, so checks are not saved.");
    setBusy("check");
    try {
      if (!(await act())) return;
      const r = await fetch(`/api/tools/${tool.slug}/check`, { method: "POST", credentials: "same-origin" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Check failed");
      onChecked(d.checks);
      onNote(d.earned ? `Thanks for checking ${tool.name}. +${d.earned} points.` : `Checked ${tool.name}. Today's check points are used up.`);
    } catch (e) {
      onNote((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function reply() {
    const comment = text.trim();
    if (!comment || !tool.threadId) return;
    if (sample) return onNote("This preview has no database, so comments are not saved.");
    setBusy("post");
    try {
      if (!(await act())) return;
      const r = await fetch(`/api/forum/threads/${tool.threadId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ comment, boardName: TOOLKIT.boardName, anonymous: true }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Comment failed");
      setText("");
      await Promise.all([thread.refetch(), qc.invalidateQueries({ queryKey: ["toolkit"], exact: true })]);
    } catch (e) {
      onNote((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const checkedLine = tool.mine
    ? `Your find. You get +${TOOLKIT.pointsDockChecked} once ${TOOLKIT.checksToCount} other people say it works.`
    : tool.checkedByMe
      ? "You checked this one."
      : isChecked(tool.checks)
        ? `${tool.checks} people say it works. Ran it too? Add your check.`
        : `Needs ${TOOLKIT.checksToCount - tool.checks} more check${TOOLKIT.checksToCount - tool.checks === 1 ? "" : "s"} to count.`;

  return (
    <div className="px-4 pb-4 sm:pl-[3.25rem] space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <a href={tool.url} target="_blank" rel="noopener noreferrer" onClick={onUse} className="inline-flex h-9 items-center gap-1 px-3 rounded-md bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 text-sm font-semibold">
          Open {tool.kind === "repo" ? "repo" : "app"} <ExternalLink className="h-3.5 w-3.5" />
        </a>
        {!tool.mine && !tool.checkedByMe && (
          <button onClick={check} disabled={busy === "check"} className="inline-flex h-9 items-center gap-1 px-3 rounded-md border border-[#47a601] text-[#47a601] dark:text-[#8ae446] text-sm font-semibold">
            {busy === "check" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} It works for me
          </button>
        )}
        <span className="text-xs text-muted-foreground">{checkedLine}</span>
      </div>

      <div className="rounded-md border border-[#E5E5E5] dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/60">
        {thread.isLoading && !sample && <div className="p-3 text-sm text-muted-foreground">Loading comments…</div>}
        {!thread.isLoading && posts.length === 0 && <div className="p-3 text-sm text-muted-foreground">No comments yet. Say what it did for you, or what tripped you up.</div>}
        <ul className="divide-y divide-[#EFEFEF] dark:divide-zinc-800">
          {posts.map((p) =>
            p.withheld ? (
              <li key={p.id} className="p-3 text-xs text-muted-foreground italic">{p.requirement}</li>
            ) : (
              <li key={p.id} className="p-3">
                <p className="text-sm whitespace-pre-wrap break-words">{p.comment}</p>
                <span className="text-[11px] text-muted-foreground">
                  {who(p)}{p.createdAt ? ` · ${formatDistanceToNowStrict(new Date(p.createdAt))} ago` : ""}
                </span>
              </li>
            )
          )}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); reply(); }} className="flex gap-2 p-2 border-t border-[#E5E5E5] dark:border-zinc-800">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder={`Tip or question about ${tool.name}`} aria-label={`Comment on ${tool.name}`} className="flex-1 h-9 px-3 rounded-md border border-[#C8C8C8] dark:border-zinc-700 bg-transparent text-base md:text-sm" />
          <button disabled={!text.trim() || busy === "post"} className={cn("inline-flex h-9 items-center gap-1 px-3 rounded-md bg-[#2689BF] text-white text-sm font-semibold", (!text.trim() || busy === "post") && "opacity-50")}>
            {busy === "post" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Post
          </button>
        </form>
      </div>
    </div>
  );
}
