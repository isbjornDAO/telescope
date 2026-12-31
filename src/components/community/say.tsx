/* eslint-disable @next/next/no-img-element */
"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useAccount } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import TextareaAutosize from "react-textarea-autosize";
import { Hammer, ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AudienceDropdown } from "@/components/forum/audience-picker";
import { EmojiButton } from "@/components/community/emoji";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useActor, usePublicTeams } from "@/hooks/use-forum";
import { useAnonymous, useDraft } from "@/hooks/use-draft";
import { toast } from "@/hooks/use-toast";
import { worldFetch } from "@/hooks/use-world";
import { findSubject } from "@/lib/forum/about";
import type { PostKind } from "@/lib/forum/types";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { STORIES } from "@/lib/stories";
import { inspectMedia, MEDIA_ACCEPT } from "@/lib/storage/media";
import { uploadMedia } from "@/lib/storage/upload-media";
import { EVERYONE, serializeAudience, type Audience } from "@/lib/world/audience";

/** Where the words go: into a conversation, onto something a team did, or somewhere the writer picks. */
export type Place = { thread: string; /** The reply this one answers. */ replyTo?: string } | { about: string } | { pick: string };

interface SayProps {
  place: Place;
  placeholder: string;
  button?: string;
  autoFocus?: boolean;
  /** Something they are building. Optional, and only on a new post. */
  kind?: PostKind | null;
  onKind?: (kind: PostKind | null) => void;
  onSaid?: (threadId: string) => void;
  /** Always under their own name: official posts take no anonymous replies. */
  signed?: boolean;
}

/** The most one post holds. The server says the same. */
const MOST = 10_000;

const KINDS = [
  { id: "build", label: "Building", hint: "Tap if this is something you are building", Icon: Hammer },
] as const;

/** The box you type in. You can write before you connect, and what you wrote is kept. */
export const Say = forwardRef<HTMLTextAreaElement, SayProps>(function Say({ place, placeholder, button = "Post", autoFocus, kind = null, onKind, onSaid, signed }, ref) {
  const picks = "pick" in place;
  const { isConnected } = useAccount();
  const { me, address, name, ready } = useActor();
  const qc = useQueryClient();
  const [text, setText] = useDraft(picks ? "new" : JSON.stringify(place));
  const [hidden, setAnonymous] = useAnonymous();
  const anonymous = hidden && !signed;
  const [spot, setSpot] = useState(picks ? place.pick : "");
  const [audience, setAudience] = useState<Audience>(EVERYONE);
  const [file, setFile] = useState<{ file: File; url: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const pickFile = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => box.current!);

  const picked = picks ? place.pick : "";
  useEffect(() => setSpot(picked), [picked]);
  useEffect(() => () => void (file && URL.revokeObjectURL(file.url)), [file]);

  const attach = (chosen: File | null | undefined) => {
    if (!chosen) return;
    const checked = inspectMedia(chosen.type, chosen.size);
    setError(checked.ok ? null : checked.error);
    if (checked.ok) setFile({ file: chosen, url: URL.createObjectURL(chosen) });
  };

  const addEmoji = (emoji: string) => {
    const at = box.current?.selectionStart ?? text.length;
    setText(text.slice(0, at) + emoji + text.slice(at));
    box.current?.focus();
  };

  async function send() {
    if (!text.trim() || sending) return;
    setError(null);
    setSending(true);
    try {
      if (!(await ready())) return;
      const said = {
        comment: text,
        anonymous,
        audience: serializeAudience(audience),
        imageHash: file ? await uploadMedia(file.file) : null,
      };
      const { threadId, xpAwarded } = await worldFetch<{ threadId: string; xpAwarded: boolean }>(...request(place, spot, onKind ? { ...said, kind } : said));
      setText("");
      setFile(null);
      setAudience(EVERYONE);
      onKind?.(null);
      if (xpAwarded) toast({ title: "+1 XP and a coin for joining in today" });
      await Promise.all([qc.invalidateQueries({ queryKey: ["forum"] }), qc.invalidateQueries({ queryKey: ["userStats", address] })]);
      onSaid?.(threadId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not go through. Your words are still here.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      className="say"
      data-writing={text || file ? "" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <span className="said-face ringed" data-ring={(!anonymous && isConnected && me?.ring) || undefined}>
        <RetroPixelAvatar face={!anonymous && isConnected} seed={(!anonymous && address) || "you"} size={picks ? 40 : 32} alt="" />
      </span>
      <div className="say-box">
        <TextareaAutosize
          ref={box}
          value={text}
          autoFocus={autoFocus}
          minRows={1}
          maxRows={14}
          maxLength={MOST}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => attach(Array.from(e.clipboardData.files)[0])}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void send();
            }
          }}
        />
        {file && (
          <p className="say-file">
            {file.file.type.startsWith("video/") ? <video src={file.url} muted /> : <img src={file.url} alt="Your picture" />}
            <Button type="button" variant="quiet" aria-label="Remove picture" onClick={() => setFile(null)}>
              <X aria-hidden="true" />
            </Button>
          </p>
        )}
        <div className="say-tools">
          <Button type="button" variant="quiet" aria-label="Add a picture or video" title="Add a picture or video" onClick={() => pickFile.current?.click()}>
            <ImagePlus aria-hidden="true" />
          </Button>
          <input
            ref={pickFile}
            type="file"
            hidden
            accept={MEDIA_ACCEPT}
            onChange={(e) => {
              attach(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <EmojiButton label="Add an emoji" onPick={addEmoji} />
          {onKind &&
            KINDS.map(({ id, label, hint, Icon }) => (
              <button key={id} type="button" className="say-pick say-kind" aria-pressed={kind === id} aria-label={label} title={hint} onClick={() => onKind(kind === id ? null : id)}>
                <Icon aria-hidden="true" /> <span>{label}</span>
              </button>
            ))}
          {picks && (
            <>
              <SpotPicker value={spot} onChange={setSpot} />
              <AudienceDropdown
                value={audience}
                onChange={setAudience}
                options={{ factionSlug: me?.faction?.slug, factionName: me?.faction?.name, regionSlug: me?.region?.slug, regionName: me?.region?.name, elder: me?.nodeType === "ELDER" }}
                className="say-pick say-who"
              />
            </>
          )}
          <span className="say-end">
            {isConnected && !signed && (
              <button type="button" className="say-pick" aria-pressed={!anonymous} onClick={() => setAnonymous(!anonymous)} title="Tap to change">
                <span>{anonymous ? "As Anonymous" : `As ${name}`}</span>
              </button>
            )}
            <Button type="submit" disabled={!text.trim() || sending}>
              {sending && <Loader2 className="animate-spin" aria-hidden="true" />}
              {button}
            </Button>
          </span>
        </div>
        {error ? (
          <p role="alert" className="said-error">
            {error}
          </p>
        ) : (
          text.length >= MOST && (
            <p role="status" className="said-error">
              A post holds {MOST.toLocaleString("en")} characters. What came after did not fit.
            </p>
          )
        )}
      </div>
    </form>
  );
});

function request(place: Place, spot: string, said: object): [string, { method: string; body: object }] {
  if ("thread" in place) return [`/api/forum/threads/${place.thread}`, { method: "POST", body: { ...said, replyTo: place.replyTo } }];
  const about = findSubject("about" in place ? place.about : spot);
  return [`/api/forum/boards/${about?.board ?? spot}/threads`, { method: "POST", body: { ...said, about: about?.key } }];
}

/** A topic, or a team. One list, because it answers one question: what is this about? */
function SpotPicker({ value, onChange }: { value: string; onChange: (spot: string) => void }) {
  const publicTeams = usePublicTeams();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="say-pick" aria-label="What is it about?">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="say-list">
        <SelectGroup>
          <SelectLabel>Topics</SelectLabel>
          {FORUM_BOARDS.map((b) => (
            <SelectItem key={b.name} value={b.name}>
              {b.title}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectGroup>
          <SelectLabel>Teams</SelectLabel>
          {STORIES.filter((s) => publicTeams.includes(s.id)).map((s) => (
            <SelectItem key={s.id} value={`org:${s.id}`}>
              {s.by}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
