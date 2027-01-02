/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Play, Plus } from "lucide-react";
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

/** Films in the row before "Show all films". */
const FEW = 8;

/** Films to watch when you like: what people shared, then Telescope's own picks. One press plays it on the screen. */
export function Films({ list, playing, onPick, onShare }: { list: Watch[]; playing?: string; onPick: (video: Watch) => void; onShare: () => void }) {
  const [all, setAll] = useState(false);
  return (
    <section className="films" aria-labelledby="films">
      <header>
        <h2 id="films">Films</h2>
        <Button type="button" variant="plain" size="sm" onClick={onShare}><Plus aria-hidden="true" /> Share a video</Button>
      </header>
      <ul>
        {(all ? list : list.slice(0, FEW)).map((video) => (
          <li key={video.id}>
            <button type="button" aria-current={playing === video.id || undefined} onClick={() => onPick(video)}>
              <Still url={video.url} play />
              <b>{video.title}</b>
              {video.by && <span>{video.by}</span>}
            </button>
          </li>
        ))}
      </ul>
      {!all && list.length > FEW && <Button type="button" variant="plain" size="sm" onClick={() => setAll(true)}>Show all {list.length} films</Button>}
    </section>
  );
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
        <DialogDescription className="happening-text">Yours, or one worth watching. It plays here right away.</DialogDescription>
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
