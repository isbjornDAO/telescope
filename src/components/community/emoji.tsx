"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { SmilePlus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useReactions } from "@/hooks/use-forum";
import type { Reaction } from "@/lib/forum/reactions";

/** The whole picker and its data load only when somebody opens it. */
const AllEmoji = dynamic(() => import("./all-emoji"), { ssr: false, loading: () => <p className="emoji-wait">Loading</p> });
const QUICK = ["👍", "💚", "🐻‍❄️", "👏", "🤔", "🔥"];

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

/** Tap one that is there to join in, or pick your own. */
export function Reactions({ target, from }: { target: string; from: Reaction[] }) {
  const { list, toggle, error } = useReactions(target, from);
  return (
    <>
      {list.map(({ emoji, count, mine }) => (
        <button key={emoji} type="button" className="reaction" aria-pressed={mine} aria-label={`${emoji} ${count}`} onClick={() => toggle(emoji)}>
          <span aria-hidden="true">{emoji}</span> {count}
        </button>
      ))}
      <EmojiButton label="React" quick onPick={toggle} />
      {error && (
        <span role="alert" className="said-error">
          {error}
        </span>
      )}
    </>
  );
}
