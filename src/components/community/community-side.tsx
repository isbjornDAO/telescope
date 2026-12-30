"use client";

import Link from "next/link";
import type { Address } from "viem";
import { useAccount } from "wagmi";
import { useUserStats } from "@/hooks/use-user-stats";
import { getRankInfo } from "@/lib/xp";
import { latestNews } from "@/lib/organisations";
import { TeamNewsList } from "@/components/community/team-news";

const NEWS = latestNews();

/** Beside the conversation: how far you are, what the teams did, and the three rules. */
export function CommunitySide() {
  const { address, isConnected } = useAccount();
  const { data } = useUserStats(address as Address, isConnected);
  const { currentProgress = 0, totalNeeded = 0 } = data?.progress ?? {};
  return (
    <div className="community-side">
      {data && (
        <section className="standing">
          <span>{getRankInfo(data.level).title}</span>
          <b>Level {data.level}</b>
          <progress max={totalNeeded || 1} value={totalNeeded ? currentProgress : 1} aria-label="Progress to the next level" />
          <p>
            {data.xp.toLocaleString("en-GB")} XP, {data.coins.toLocaleString("en-GB")} coins to spend. <Link href="/shop">Open the shop</Link>
          </p>
        </section>
      )}
      <section>
        <h2>From the teams</h2>
        <TeamNewsList news={NEWS} max={4} />
        <Link href="/community/organisations" className="more-link">
          All organisations
        </Link>
      </section>
      <section>
        <h2>House rules</h2>
        <ol className="rules">
          <li>Be kind. Argue with the idea.</li>
          <li>Say where a number came from.</li>
          <li>No selling.</li>
        </ol>
      </section>
    </div>
  );
}
