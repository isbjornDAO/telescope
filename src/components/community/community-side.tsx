"use client";

import Link from "next/link";
import type { Address } from "viem";
import { useAccount } from "wagmi";
import { RankedVote } from "@/components/vote/ballot";
import { useHappenings } from "@/hooks/use-happenings";
import { useUserStats } from "@/hooks/use-user-stats";
import { comingUp, when } from "@/lib/happenings";
import { shortDate } from "@/lib/organisations";
import { getRankInfo } from "@/lib/xp";

/** Beside the conversation: how far you are, the vote, and the events and trips coming up. */
export function CommunitySide() {
  return (
    <aside className="community-side">
      <Standing />
      <RankedVote small />
      <ComingUp />
      <details className="rules">
        <summary>House rules</summary>
        <ol>
          <li>Be kind. Argue with the idea.</li>
          <li>Say where a number came from.</li>
          <li>No selling.</li>
        </ol>
      </details>
    </aside>
  );
}

/** The vote, inside the stream on screens with no room for a side column. */
export const InBetween = () => (
  <div className="between">
    <RankedVote small />
  </div>
);

function Standing() {
  const { address, isConnected } = useAccount();
  const { data } = useUserStats(address as Address, isConnected);
  if (!data) return null;
  const { currentProgress = 0, totalNeeded = 0 } = data.progress ?? {};
  return (
    <section className="standing">
      <span>{getRankInfo(data.level).title}</span>
      <b>Level {data.level}</b>
      <progress max={totalNeeded || 1} value={totalNeeded ? currentProgress : 1} aria-label="Progress to the next level" />
      <p>
        {data.xp.toLocaleString("en-GB")} XP, {data.coins.toLocaleString("en-GB")} coins. <Link href="/shop">Open the shop</Link>
      </p>
    </section>
  );
}

const time = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function ComingUp() {
  const next = comingUp(useHappenings()).slice(0, 4);
  if (!next.length) return null;
  return (
    <section className="coming-up">
      <h2>Coming up</h2>
      <ul>
        {next.map((h) => (
          <li key={h.id}>
            <Link href={h.talk ?? "/calendar"}>
              <b>{h.title}</b>
              <span>{h.onNow ? "On now" : h.kind === "trip" ? `${shortDate(h.starts)}, with ${h.by}` : time.format(when(h.starts))}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
