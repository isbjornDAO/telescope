"use client";

import Link from "next/link";
import type { Address } from "viem";
import { useAccount } from "wagmi";
import { TeamMark } from "@/components/mark";
import { RankedVote } from "@/components/vote/ballot";
import { useHappenings } from "@/hooks/use-happenings";
import { useUserStats } from "@/hooks/use-user-stats";
import { teamUpdates } from "@/lib/forum/about";
import { clockTime, comingUp, dayKey } from "@/lib/happenings";
import { shortDate } from "@/lib/organisations";
import { getRankInfo } from "@/lib/xp";

/** Beside the conversation: how far you are, the vote, and the events and trips coming up. */
export function CommunitySide() {
  return (
    <aside className="community-side">
      <Standing />
      <ComingUp />
      <RankedVote small />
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

/** A little way down the stream: the news to talk about, and the vote on screens with no room for a side column. */
export const InBetween = ({ board }: { board?: string }) => (
  <div className="between">
    <NewsToTalkAbout board={board} />
    <RankedVote small />
  </div>
);

/** The newest from Stories, one line each. */
function NewsToTalkAbout({ board }: { board?: string }) {
  const news = teamUpdates({ board, today: dayKey(new Date()) }).filter((s) => s.kind === "news").slice(0, 3);
  if (!news.length) return null;
  return (
    <section className="news-lines">
      <h2>New in Stories. What do you think?</h2>
      <ul>
        {news.map(({ key, team, title, date }) => (
          <li key={key}>
            <Link href={`/community?about=${encodeURIComponent(key)}`}>
              <TeamMark team={team} />
              <span>
                <b>{title}</b>
                <span>
                  {team.by}, {shortDate(date)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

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

function ComingUp() {
  const next = comingUp(useHappenings().filter((h) => h.kind !== "day")).slice(0, 4);
  if (!next.length) return null;
  return (
    <section className="coming-up">
      <h2>Coming up</h2>
      <ul>
        {next.map((h) => (
          <li key={h.id}>
            <Link href={h.room ?? h.talk ?? "/calendar"}>
              <b>{h.title}</b>
              <span>{h.onNow ? "On now" : h.kind === "trip" ? `${shortDate(h.starts)}, with ${h.by}` : clockTime(h.starts)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
