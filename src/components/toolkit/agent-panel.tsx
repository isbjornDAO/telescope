"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Copy, KeyRound, Loader2, Trash2 } from "lucide-react";
import { RetroBox } from "@/components/world/primitives";
import { useWorldSession } from "@/hooks/use-world";
import { useActAsMe } from "@/components/toolkit/use-act";

interface KeyRow {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

function CopyLine({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-start gap-2">
      <code className="flex-1 px-2 py-1.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[11px] leading-snug break-all">{text}</code>
      <button
        onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {})}
        className="retro-btn-secondary !h-8 !min-w-8 px-2 text-xs text-zinc-800 shrink-0"
        aria-label="Copy"
      >
        {done ? "Copied" : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

/**
 * Plug an agent in. Without a key it can search and read. With a key made
 * here, it can also add finds and say what helped, and that counts for
 * your wallet. The full key is shown once, right after it is made.
 */
export function AgentPanel({ sample }: { sample: boolean }) {
  const world = useWorldSession();
  const act = useActAsMe();
  const qc = useQueryClient();
  const [origin, setOrigin] = useState("https://telescope.wtf");
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);

  const keys = useQuery<{ keys: KeyRow[] }>({
    queryKey: ["toolkit", "agent-keys", world.me?.address],
    enabled: world.isSignedIn && !sample,
    queryFn: async () => {
      const r = await fetch("/api/agent-keys", { cache: "no-store", credentials: "same-origin" });
      if (!r.ok) throw new Error("Could not load your keys");
      return r.json();
    },
  });

  const url = `${origin}/api/mcp`;
  const readCmd = `claude mcp add telescope --transport http ${url}`;
  const keyCmd = fresh ? `claude mcp add telescope --transport http ${url} --header "Authorization: Bearer ${fresh}"` : null;

  async function makeKey() {
    setErr(null);
    if (sample) return setErr("Agent keys are off on this preview: it has no database.");
    setBusy(true);
    try {
      if (!(await act())) return;
      const r = await fetch("/api/agent-keys", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ name: "My agent" }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not make a key");
      setFresh(d.key);
      qc.invalidateQueries({ queryKey: ["toolkit", "agent-keys"] });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    const r = await fetch(`/api/agent-keys/${id}`, { method: "DELETE", credentials: "same-origin" });
    if (r.ok) qc.invalidateQueries({ queryKey: ["toolkit", "agent-keys"] });
  }

  return (
    <RetroBox title="Plug in your agent" icon={<Bot />}>
      <div className="space-y-3 text-sm">
        {!fresh ? (
          <>
            <p>Your agent searches the toolkit over MCP. Paste this into Claude Code, or add the link as a connector anywhere else.</p>
            <CopyLine text={readCmd} />
            <p className="text-muted-foreground">Want it to add finds and earn for you? Make a key.</p>
            <button onClick={makeKey} disabled={busy} className="retro-btn retro-btn-green h-9 px-4 text-sm gap-1.5">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Make an agent key
            </button>
          </>
        ) : (
          <>
            <p className="font-semibold">Your key is in this command. Copy it now: it won&apos;t be shown again.</p>
            <CopyLine text={keyCmd!} />
            <button onClick={() => setFresh(null)} className="text-xs underline text-muted-foreground">Done</button>
          </>
        )}
        {err && <p role="alert" className="text-[#D9383A] text-xs">{err}</p>}
        {(keys.data?.keys.length ?? 0) > 0 && (
          <ul className="border-t border-[#E5E5E5] dark:border-zinc-800 pt-2 space-y-1">
            {keys.data!.keys.map((k) => (
              <li key={k.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate"><code>{k.prefix}…</code> {k.lastUsedAt ? "used recently" : "not used yet"}</span>
                <button onClick={() => revoke(k.id)} className="inline-flex items-center gap-1 text-[#D9383A]" aria-label={`Revoke key ${k.prefix}`}>
                  <Trash2 className="h-3.5 w-3.5" /> Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </RetroBox>
  );
}
