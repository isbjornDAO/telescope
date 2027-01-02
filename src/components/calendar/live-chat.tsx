"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, SendHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { Tick } from "@/components/tick";
import { useAdminStatus } from "@/hooks/use-admin-status";
import { useChat, type Line } from "@/hooks/use-chat";
import { useAnonymous, useDraft } from "@/hooks/use-draft";
import { useActor } from "@/hooks/use-forum";

const LONGEST = 300;
/** One tap says hello, when nobody has said anything yet. */
const HELLOS = ["👋", "🐻‍❄️", "❄️", "🌍"];
/** This close to the newest line still counts as reading along. */
const NEAR = 40;

/** Everyone watching, in one conversation. Nothing said yet takes one line, and it grows into whatever height it is given. */
export const LiveChat = ({ room, title = true }: { room: string; /** Off where something above it already says "Live chat". */ title?: boolean }) => <Room key={room} room={room} title={title} />;

function Room({ room, title }: { room: string; title: boolean }) {
  const { lines, mine, isLoading, isError, say, remove } = useChat(room);
  const { isConnected, me, address, name, ready } = useActor();
  const { data: admin } = useAdminStatus(address, isConnected);
  const [text, setText] = useDraft(`chat-${room}`);
  const [anonymous, setAnonymous] = useAnonymous();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const typed = useRef(text);
  typed.current = text;
  const { list, waiting, heard, toEnd, onScroll } = useReading(isLoading ? null : lines, mine);
  const runs = Boolean(me?.isAdmin || admin?.isAdmin);
  /** Nobody has said anything yet: one tap says hello, and the list takes no room. */
  const hello = !lines.length && !isLoading && !isError;

  async function send(hello?: string) {
    if (!(hello ?? text).trim() || sending) return;
    setError(null);
    setSending(true);
    let words = "";
    try {
      if (!(await ready())) return;
      words = hello ?? typed.current.trim();
      if (!words) return;
      if (words.length > LONGEST) {
        words = "";
        return setError(`Keep it under ${LONGEST} characters.`);
      }
      if (!hello) setText("");
      await say(words, anonymous, { name: (!anonymous && name) || "Anonymous", address: (!anonymous && address) || null, avatar: null, verified: null }, anonymous ? undefined : me?.ring);
    } catch (e) {
      // Back in the box, in front of anything typed since.
      if (words && !hello) setText([words, typed.current].filter(Boolean).join(" "));
      setError(e instanceof Error ? e.message : "That did not go through. Your words are still here.");
    } finally {
      setSending(false);
    }
  }

  async function takeAway(id: string) {
    setError(null);
    try {
      if (!(await ready())) return;
      list.current?.focus();
      await remove(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not go through.");
    }
  }

  return (
    <section className="chat" aria-label="Live chat" data-quiet={hello ? "" : undefined}>
      {(title || hello) && (
        <header>
          {title && <h4>Live chat</h4>}
          {hello && <div className="chat-hello">{HELLOS.map((h) => <button key={h} type="button" aria-label={`Send ${h}`} disabled={sending} onClick={() => void send(h)}>{h}</button>)}</div>}
        </header>
      )}
      <div className="chat-body">
        <div className="chat-scroll" ref={list} onScroll={onScroll} tabIndex={hello ? -1 : 0} role="group" aria-label="Messages">
          {lines.length > 0 ? (
            <ol>
              {lines.map((line) => (
                <Message key={line.id} line={line} onRemove={!line.sending && (runs || mine.includes(line.id)) ? () => void takeAway(line.id) : undefined} />
              ))}
            </ol>
          ) : (
            !hello && <p className="chat-empty">{isLoading ? "Loading the chat" : "The chat did not load. Try again in a moment."}</p>
          )}
        </div>
        {waiting && (
          <Button type="button" size="sm" variant="plain" className="chat-new" onClick={toEnd}>
            <ArrowDown aria-hidden="true" /> New messages
          </Button>
        )}
      </div>
      <p role="status" className="sr-only">{heard}</p>
      <form
        className="chat-write"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div>
          <input className="field" value={text} maxLength={LONGEST} placeholder="Say something" aria-label="Say something in the chat" autoComplete="off" enterKeyHint="send" onChange={(e) => setText(e.target.value)} />
          <Button type="submit" variant="plain" size="icon" aria-label="Send" title="Send" disabled={!text.trim() || sending}>
            <SendHorizontal aria-hidden="true" />
          </Button>
        </div>
        {isConnected && (
          <button type="button" className="say-pick" aria-pressed={!anonymous} onClick={() => setAnonymous(!anonymous)} title="Tap to change">
            {anonymous ? "As Anonymous" : `As ${name}`}
          </button>
        )}
        {error && <p role="alert" className="said-error">{error}</p>}
      </form>
    </section>
  );
}

function Message({ line: { author, seed, text, sending, ring }, onRemove }: { line: Line; onRemove?: () => void }) {
  const profile = author.address && `/profile/${author.address}`;
  const face = <RetroPixelAvatar face={Boolean(author.address)} avatarUrl={author.avatar} seed={seed} size={24} alt="" />;
  return (
    <li className="chat-line" data-sending={sending ? "" : undefined}>
      {profile ? <Link href={profile} className="said-face ringed" data-ring={ring} tabIndex={-1} aria-hidden="true">{face}</Link> : <span className="said-face ringed">{face}</span>}
      <p>
        {profile ? <Link href={profile}><b>{author.name}</b></Link> : <b>{author.name}</b>}{" "}
        {author.verified && (
          <>
            <span title={author.verified.role ? `${author.verified.role}, ${author.verified.name}` : author.verified.name}><Tick kind="person" size={14} /></span>{" "}
          </>
        )}
        <span>{text}</span>
      </p>
      {onRemove && (
        <Button type="button" variant="quiet" aria-label={`Remove: ${text}`} title="Remove" onClick={onRemove}>
          <X aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}

/** Stays at the newest line until the reader scrolls up. `heard` is what a screen reader is told: only what is new, never the list. */
function useReading(lines: Line[] | null, mine: string[]) {
  const list = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const seen = useRef<Set<string> | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [heard, setHeard] = useState("");

  const drop = () => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  };
  const toEnd = () => {
    drop();
    list.current?.focus();
  };
  const onScroll = () => {
    const box = list.current!;
    atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR;
    if (atEnd.current) setWaiting(false);
  };

  useLayoutEffect(() => {
    if (!lines) return;
    const known = seen.current;
    const fresh = known ? lines.filter((l) => !known.has(l.id)) : [];
    seen.current = new Set([...Array.from(known ?? []), ...lines.map((l) => l.id)]);
    const others = fresh.filter((l) => !l.sending && !mine.includes(l.id));
    if (atEnd.current || fresh.some((l) => l.sending)) drop();
    else if (others.length) setWaiting(true);
    if (others.length) setHeard(others.length === 1 ? `${others[0].author.name}: ${others[0].text}` : `${others.length} new messages`);
  }, [lines, mine]);

  // A phone's keyboard makes the box shorter.
  useEffect(() => {
    const watch = new ResizeObserver(() => atEnd.current && drop());
    if (list.current) watch.observe(list.current);
    return () => watch.disconnect();
  }, []);

  return { list, waiting, heard, toEnd, onScroll };
}
