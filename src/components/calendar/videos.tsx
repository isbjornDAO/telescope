/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Play } from "lucide-react";
import { StreamItem } from "@/components/community/stream-item";
import { Player } from "@/components/player";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useActor, useConversation } from "@/hooks/use-forum";
import { useAnonymous } from "@/hooks/use-draft";
import { worldFetch } from "@/hooks/use-world";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { streamFrom } from "@/lib/live";
import { pictureOf, type VideoView } from "@/lib/videos";

/** A still picture with a play mark. A plain sky stands in when there is no picture. */
export function Still({ url, live }: { url: string | null; live?: boolean }) {
  const picture = pictureOf(url);
  const [failed, setFailed] = useState(false);
  return (
    <span className="still">
      {picture && !failed && <img src={picture} alt="" loading="lazy" onError={() => setFailed(true)} />}
      <Play aria-hidden="true" />
      {live && <b>Live</b>}
    </span>
  );
}

export const VideoCard = ({ href, url, title, note, replies = 0 }: { href: string; url: string | null; title: string; note: string | null; replies?: number }) => (
  <Link href={href} className="video">
    <Still url={url} />
    <b>{title}</b>
    <span>
      {note}
      {replies > 0 && <><MessageCircle aria-hidden="true" /> <span aria-label={`${replies} ${replies === 1 ? "reply" : "replies"}`}>{replies}</span></>}
    </span>
  </Link>
);

/** Posts a video the way any post is made, so replies, reactions and moderation all work on it. */
function useShare(onShared?: () => void) {
  const { ready, name, isConnected } = useActor();
  const [anonymous, setAnonymous] = useAnonymous();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();
  const router = useRouter();
  const share = async ({ url, board, words, title }: { url: string; board: string; words: string; title?: string }) => {
    if (sending) return;
    setError(null);
    if (!streamFrom(url)?.embed) return setError("Use the link of one video, from YouTube, Vimeo or Twitch.");
    setSending(true);
    try {
      if (!(await ready())) return;
      const { threadId } = await worldFetch<{ threadId: string }>(`/api/forum/boards/${board}/threads`, {
        method: "POST",
        body: { comment: [words.trim(), url].filter(Boolean).join("\n\n"), subject: title || null, anonymous },
      });
      await qc.invalidateQueries({ queryKey: ["forum"] });
      onShared?.();
      router.replace(`/calendar?video=${threadId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not go through. Your words are still here.");
    } finally {
      setSending(false);
    }
  };
  const as = isConnected && (
    <button type="button" className="say-pick" aria-pressed={!anonymous} onClick={() => setAnonymous(!anonymous)} title="Tap to change">
      {anonymous ? "As Anonymous" : `As ${name}`}
    </button>
  );
  return { share, sending, error, as };
}

export function ShareVideo({ onClose }: { onClose: () => void }) {
  const { share, sending, error, as } = useShare(onClose);
  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent className="happening project-window">
        <DialogTitle>Share a video</DialogTitle>
        <DialogDescription className="happening-text">Yours, or one worth watching. It plays here and people can talk about it.</DialogDescription>
        <form
          className="form form-bare"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const said = (name: string) => String(form.get(name) ?? "").trim();
            void share({ url: said("url"), board: said("board"), words: said("words") });
          }}
        >
          <label className="form-wide">Link<input name="url" type="url" required placeholder="https://" /><small>YouTube, Vimeo or Twitch.</small></label>
          <label className="form-wide">Topic<select name="board" defaultValue="wildlife">{FORUM_BOARDS.map((b) => <option key={b.name} value={b.name}>{b.title}</option>)}</select></label>
          <label className="form-wide">Say something about it<textarea name="words" rows={3} maxLength={2000} /></label>
          {error && <p role="alert" className="said-error form-wide">{error}</p>}
          <div className="story-actions form-wide">
            <Button type="submit" disabled={sending}>{sending ? "Sharing…" : "Share it"}</Button>
            {as}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** A video with its conversation beside it. The first person to say something about a pick starts one. */
export function VideoRoom({ video }: { video: VideoView }) {
  const { data: talk, isError } = useConversation(video.threadId ?? undefined);
  return (
    <section className="room" aria-labelledby="room">
      <div className="room-screen">
        <Player key={video.url} url={video.url} title={video.title} start />
        <div className="room-about">
          <h2 id="room">{video.title}</h2>
          <p className="room-who">
            {video.by && <span>{video.by}</span>}
            <Link href={`/community?board=${video.board.name}`}>{video.board.title}</Link>
          </p>
        </div>
      </div>
      <div className="room-talk">
        {video.threadId ? talk ? <StreamItem item={talk.thread} posts={talk.posts} open /> : <p className="room-quiet">{isError ? "The conversation did not load. Try again in a moment." : "Loading"}</p> : <FirstWord video={video} />}
      </div>
    </section>
  );
}

function FirstWord({ video }: { video: VideoView }) {
  const { share, sending, error, as } = useShare();
  const [words, setWords] = useState("");
  return (
    <form
      className="first-word"
      onSubmit={(e) => {
        e.preventDefault();
        void share({ url: video.url, board: video.board.name, words, title: video.title.slice(0, 200) });
      }}
    >
      <label htmlFor="first-word">Nobody has said anything yet</label>
      <textarea id="first-word" rows={4} maxLength={2000} value={words} onChange={(e) => setWords(e.target.value)} placeholder="What did you think?" />
      {error && <p role="alert" className="said-error">{error}</p>}
      <div className="story-actions">
        <Button type="submit" disabled={!words.trim() || sending}>{sending ? "Posting…" : "Post"}</Button>
        {as}
      </div>
    </form>
  );
}
