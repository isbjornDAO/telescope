"use client";

import { EmojiPicker } from "frimousse";

/** Emoji names and groups come from our own server (public/emoji), so no other site learns who is picking. */
export default function AllEmoji({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <EmojiPicker.Root className="emoji-all" columns={8} emojibaseUrl="/emoji" onEmojiSelect={({ emoji }) => onPick(emoji)}>
      <EmojiPicker.Search className="emoji-search" placeholder="Find an emoji" autoFocus />
      <EmojiPicker.Viewport className="emoji-view">
        <EmojiPicker.Loading className="emoji-wait">Loading</EmojiPicker.Loading>
        <EmojiPicker.Empty className="emoji-wait">No emoji with that name</EmojiPicker.Empty>
        <EmojiPicker.List className="emoji-list" />
      </EmojiPicker.Viewport>
    </EmojiPicker.Root>
  );
}
