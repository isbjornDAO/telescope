"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { ArrowBigUp, SmilePlus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useReactions } from "@/hooks/use-forum";
import type { Reaction } from "@/lib/forum/reactions";

/** The whole picker and its data load only when somebody opens it. */
const AllEmoji = dynamic(() => import("./all-emoji"), { ssr: false, loading: () => <p className="emoji-wait">Loading</p> });
/** Kept as an ordinary reaction, so one person still counts once. */
const UP = "👍";
const SHOWN = 3;
const QUICK = ["💚", "🐻‍❄️", "👏", "🤔", "🔥", "🎉"];

export function EmojiButton({ label, onPick, quick }: { label: string; onPick: (emoji: string) => void; quick?: boolean }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(!quick);
  const pick = (emoji: string) => {
    onPick(emoji);
    setOpen(false);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(now) => {
        setOpen(now);
        if (now) setAll(!quick);
      }}
    >
      <PopoverTrigger className={buttonVariants({ variant: "quiet" })} aria-label={label} title={label}>
        <SmilePlus aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent className="emoji-pop" side="top">
        {all ? (
          <AllEmoji onPick={pick} />
        ) : (
          <div className="emoji-quick">
            {QUICK.map((emoji) => (
              <button key={emoji} type="button" onClick={() => pick(emoji)}>
                {emoji}
              </button>
            ))}
            <button type="button" className="emoji-more" onClick={() => setAll(true)}>
              All
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** An upvote, whatever stands beside it, and the emoji. Tap one that is there to join in, or pick your own. */
export function Reactions({ target, from, children, end }: { target: string; from: Reaction[]; children?: ReactNode; /** At the far end of the row. */ end?: ReactNode }) {
  const { list, toggle, error } = useReactions(target, from);
  const up = list.find((r) => r.emoji === UP);
  // Your own first, so one you just picked is always seen.
  const shown = list.filter((r) => r.emoji !== UP).sort((a, b) => Number(b.mine) - Number(a.mine)).slice(0, SHOWN);
  return (
    <>
      <Button type="button" variant="quiet" className="upvote" aria-pressed={Boolean(up?.mine)} aria-label={`Upvote${up ? `, ${up.count} so far` : ""}`} title="Upvote" onClick={() => void toggle(UP)}>
        <ArrowBigUp aria-hidden="true" /> {up?.count}
      </Button>
      {children}
      <EmojiButton label="React" quick onPick={toggle} />
      {shown.length > 0 && (
        <span className="said-chips">
          {shown.map(({ emoji, count, mine }) => (
            <button key={emoji} type="button" className="reaction" aria-pressed={mine} aria-label={`${emoji} ${count}`} onClick={() => toggle(emoji)}>
              <span aria-hidden="true">{emoji}</span> {count}
            </button>
          ))}
        </span>
      )}
      {end && <span className="said-end">{end}</span>}
      {error && (
        <span role="alert" className="said-error">
          {error}
        </span>
      )}
    </>
  );
}
