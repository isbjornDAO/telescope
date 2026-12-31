"use client";

import { useState } from "react";
import Link from "next/link";
import Autosize from "react-textarea-autosize";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { useActor } from "@/hooks/use-forum";
import { useWorldMutation, useWorldQuery, worldFetch } from "@/hooks/use-world";
import { ago } from "@/lib/ago";
import type { Ring } from "@/lib/trophies";

interface Message { id: string; authorAddress?: string | null; authorName: string; content: string; createdAt: string; ring?: Ring }

/** Notes people leave on someone's profile. Signed, so nobody can write as somebody else. */
export function Wall({ address, name, mine }: { address: string; name: string; mine: boolean }) {
  const url = `/api/users/${encodeURIComponent(address)}/wall`;
  const { address: me, me: account, ready } = useActor();
  const { data = [], refetch } = useWorldQuery<Message[]>(["wall", address], url);
  const [words, setWords] = useState("");
  const post = useWorldMutation(async () => {
    if (!(await ready())) return;
    await worldFetch(url, { method: "POST", body: { content: words.trim() } });
    setWords("");
    await refetch();
  });
  const remove = useWorldMutation(async (id: string) => {
    await worldFetch(`${url}?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refetch();
  });
  const error = post.error ?? remove.error;

  return (
    <section className="talk" aria-label="Notes">
      <form className="talk-write say" onSubmit={(e) => { e.preventDefault(); if (words.trim()) post.mutate(undefined); }}>
        <span className="said-face ringed" data-ring={account?.ring}><RetroPixelAvatar face={Boolean(me)} seed={me ?? "you"} size={42} alt="" /></span>
        <div className="say-box">
          <Autosize value={words} onChange={(e) => setWords(e.target.value)} maxLength={500} minRows={1} placeholder={mine ? "Leave a note for your visitors" : `Say hello to ${name}`} aria-label="Your note" />
          <div className="say-tools">
            <Button type="submit" disabled={!words.trim() || post.isPending}>{post.isPending ? "Posting…" : "Post"}</Button>
          </div>
        </div>
      </form>
      {error && <p role="alert" className="said-error">{(error as Error).message}</p>}
      {data.length > 0 && (
        <div className="stream">
          {data.map((m) => (
            <article key={m.id} className="said">
              <div className="said-person">
                <span className="said-face ringed" data-ring={m.ring}><RetroPixelAvatar face={Boolean(m.authorAddress)} seed={m.authorAddress ?? m.id} size={46} alt="" /></span>
                <div>
                  <p className="said-by">{m.authorAddress ? <Link href={`/profile/${m.authorAddress}`}><b>{m.authorName}</b></Link> : <b>{m.authorName}</b>}<time dateTime={m.createdAt}>{ago(m.createdAt)}</time></p>
                  <p className="words whitespace-pre-wrap">{m.content}</p>
                </div>
                {(mine || account?.isAdmin || (me && m.authorAddress?.toLowerCase() === me.toLowerCase())) && (
                  <Button type="button" variant="quiet" aria-label="Delete this note" onClick={() => remove.mutate(m.id)}><Trash2 aria-hidden /></Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
