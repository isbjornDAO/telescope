/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAnonymous } from "@/hooks/use-draft";
import { useActor } from "@/hooks/use-forum";
import { worldFetch } from "@/hooks/use-world";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { streamFrom } from "@/lib/live";
import { satThumb, satUrl } from "@/lib/sightings";
import { channelOf, pictureOf, type Watch } from "@/lib/videos";

/** The video's own still picture, or the place it is about seen from above, or a plain sky. A large one shows its small one until it is here. */
export function Still({ url, photo, play, large }: { url?: string | null; photo?: string | null; /** It can be watched now. */ play?: boolean; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  const picture = (!failed && pictureOf(url)) || (photo && (large ? satUrl : satThumb)(photo));
  return <span className="still" style={large && photo ? { backgroundImage: `url(${satThumb(photo)})` } : undefined}>{picture && <img src={picture} alt="" loading="lazy" onError={() => setFailed(true)} />}{play && <Play aria-hidden="true" />}</span>;
}

/** Shares a video the way any post is made, so replies, reactions and moderation all work on it. */
export function ShareVideo({ onClose, onShared }: { onClose: () => void; onShared: (video: Watch) => void }) {
  const { ready, name, isConnected } = useActor();
  const [anonymous, setAnonymous] = useAnonymous();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();

  async function share(url: string, board: string, words: string) {
    if (sending) return;
    setError(null);
    const stream = streamFrom(url);
    if (!stream?.embed || stream.post) return setError("Use the link of one video, from YouTube, Vimeo or Twitch.");
    setSending(true);
    try {
      if (!(await ready())) return;
      const { threadId } = await worldFetch<{ threadId: string }>(`/api/forum/boards/${board}/threads`, { method: "POST", body: { comment: [words, url].filter(Boolean).join("\n\n"), anonymous } });
      void qc.invalidateQueries({ queryKey: ["forum"] });
      onShared({ id: threadId, channel: channelOf(board), url, title: words.split("\n")[0].slice(0, 90) || "A new video", by: null, threadId, replies: 0, at: new Date().toISOString() });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not go through. Your words are still here.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent className="happening project-window">
        <DialogTitle>Share a video</DialogTitle>
        <DialogDescription className="happening-text">Yours, or one worth watching. It goes on the TV guide right away.</DialogDescription>
        <form
          className="form form-bare"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const said = (field: string) => String(form.get(field) ?? "").trim();
            void share(said("url"), said("board"), said("words"));
          }}
        >
          <label className="form-wide">Link<input name="url" type="url" required placeholder="https://" /><small>YouTube, Vimeo or Twitch.</small></label>
          <label className="form-wide">Topic<select name="board" defaultValue="wildlife">{FORUM_BOARDS.map((b) => <option key={b.name} value={b.name}>{b.title}</option>)}</select></label>
          <label className="form-wide">Say something about it<textarea name="words" rows={3} maxLength={2000} /></label>
          {error && <p role="alert" className="said-error form-wide">{error}</p>}
          <div className="story-actions form-wide">
            <Button type="submit" disabled={sending}>{sending ? "Sharing…" : "Share it"}</Button>
            {isConnected && (
              <button type="button" className="say-pick" aria-pressed={!anonymous} onClick={() => setAnonymous(!anonymous)} title="Tap to change">
                {anonymous ? "As Anonymous" : `As ${name}`}
              </button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
