"use client";

import { ArrowBigUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Votes } from "@/lib/project-votes";

interface Props {
  title: string;
  votes?: Votes;
  /** Nobody votes for their own. */
  own?: boolean;
  /** With the word beside the arrow, where there is room for it. */
  word?: boolean;
  onVote: () => void;
}

/** The upvote a post gets, on a project. One tap, and one more to take it back. */
export function VoteButton({ title, votes, own, word, onVote }: Props) {
  const count = votes?.count ?? 0;
  return (
    <Button
      type="button"
      variant="quiet"
      className="upvote vote"
      disabled={own}
      aria-pressed={Boolean(votes?.mine)}
      aria-label={`Vote for ${title}${count ? `, ${count} so far` : ""}`}
      title={own ? "This one is yours" : votes?.mine ? "Take your vote back" : "Vote for it"}
      onClick={onVote}
    >
      <ArrowBigUp aria-hidden="true" />
      {word && <span>{votes?.mine ? "Voted" : "Vote"}</span>}
      {count > 0 && <b>{count}</b>}
    </Button>
  );
}
