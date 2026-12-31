"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { Button } from "@/components/ui/button";
import { useSignIn } from "@/components/sign-in/context";
import { useWorldQuery, useWorldSession, worldFetch } from "@/hooks/use-world";
import { MIN_VOTES, QUESTION, type Result } from "@/lib/vote";

const PLACES = ["First", "Second", "Third"];
const closes = new Date(QUESTION.closes);

/** Tap your favourite, then the next. Tap again to take one back. `small` sits beside the conversation. */
export function RankedVote({ small }: { small?: boolean }) {
  const Title = small ? "h2" : "h1";
  const [ranked, setRanked] = useState<string[]>([]);
  const { isConnected } = useAccount();
  const { open: connect } = useSignIn();
  const { isLoading, signIn, isSignedIn, mismatch } = useWorldSession();
  const qc = useQueryClient();
  const { data: result } = useWorldQuery<Result>(["vote", QUESTION.id], "/api/world/vote");
  const send = useMutation({
    mutationFn: async () => {
      if (!isSignedIn || mismatch) await signIn.mutateAsync();
      await worldFetch("/api/world/vote", { method: "POST", body: { question: QUESTION.id, ranked } });
      await qc.invalidateQueries({ queryKey: ["world", "vote"] });
    },
  });
  const shut = result ? !result.open : false;
  const winner = QUESTION.options.find((o) => o.id === result?.winner);
  const tap = (id: string) => {
    send.reset();
    setRanked((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
  };

  return (
    <section className={small ? "ballot ballot-small" : "ballot"}>
      <Title>{QUESTION.ask}</Title>
      <p>{shut ? "This vote has closed." : small ? "Tap them in the order you want them." : "Tap them in the order you want them. If your first choice goes out, your vote moves to the next."}</p>
      <ul>
        {QUESTION.options.map((o) => {
          const at = ranked.indexOf(o.id);
          return (
            <li key={o.id} data-on={at >= 0 || undefined}>
              <button type="button" disabled={shut} aria-pressed={at >= 0} onClick={() => tap(o.id)}>
                <i aria-hidden="true">{at >= 0 ? at + 1 : ""}</i>
                <span>
                  <b>{o.title}</b>
                  {at >= 0 && <small>{PLACES[at]} choice</small>}
                  {result?.firstChoices && <small>{result.firstChoices[o.id]} first choices</small>}
                </span>
              </button>
              <Link href={`/community?about=${encodeURIComponent(o.about)}`}>Talk about it</Link>
            </li>
          );
        })}
      </ul>
      {!shut && (
        <Button type="button"  disabled={!ranked.length || send.isPending || isLoading} onClick={() => (isConnected ? send.mutate() : connect())}>
          {send.isPending ? "Saving" : isConnected ? "Cast my vote" : "Connect to vote"}
        </Button>
      )}
      <p role="status" className="ballot-said">
        {send.isSuccess && "Your vote is in. You can change it until the vote closes."}
        {send.isError && `Your vote was not saved. ${send.error instanceof Error ? send.error.message : "Try again."}`}
      </p>
      <p className="fine">
        {result && `${result.votes} ${result.votes === 1 ? "vote" : "votes"} so far. `}
        {shut
          ? winner
            ? `The winner is "${winner.title}".`
            : `No result: fewer than ${MIN_VOTES} votes, or a tie.`
          : `Closes ${closes.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. ${small ? "" : `Totals show then, once at least ${MIN_VOTES} people have voted. `}Nobody sees how you voted.`}
        {small && " "}
        {small && <Link href="/community/vote">How it works, and the treasury</Link>}
      </p>
    </section>
  );
}
