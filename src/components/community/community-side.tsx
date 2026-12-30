"use client";

import Link from "next/link";
import type { Address } from "viem";
import { useQuery } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { RankedVote } from "@/components/vote/ballot";
import { useUserStats } from "@/hooks/use-user-stats";
import { shortDate, upcomingVisits } from "@/lib/organisations";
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

interface Happening { id: string; name: string; scheduledStartTime: string; scheduledEndTime: string | null; status?: number }

const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const HOURS = 2 * 60 * 60 * 1000;

function ComingUp() {
  const { data = [] } = useQuery({
    queryKey: ["discord", "events"],
    queryFn: async (): Promise<Happening[]> => {
      const res = await fetch("/api/discord/events");
      const { events } = res.ok ? await res.json() : { events: [] };
      return Array.isArray(events) ? events : [];
    },
    staleTime: 5 * 60_000,
  });
  const now = Date.now();
  const events = data
    .filter((e) => e.status === 2 || (e.scheduledEndTime ? Date.parse(e.scheduledEndTime) : Date.parse(e.scheduledStartTime) + HOURS) >= now)
    .map((e) => ({
      at: e.scheduledStartTime,
      title: e.name,
      note: Date.parse(e.scheduledStartTime) <= now ? "On now" : day.format(new Date(e.scheduledStartTime)),
      href: "/calendar",
    }));
  const trips = upcomingVisits(new Date(now).toISOString().slice(0, 10)).map((v) => ({
    at: v.from,
    title: v.title,
    note: `${shortDate(v.from)}, with ${v.host ?? v.story.by}`,
    href: `/community?about=${encodeURIComponent(`trip:${v.story.id}:${v.from}`)}`,
  }));
  const next = [...events, ...trips].sort((a, b) => a.at.localeCompare(b.at)).slice(0, 4);
  if (!next.length) return null;
  return (
    <section className="coming-up">
      <h2>Coming up</h2>
      <ul>
        {next.map((x) => (
          <li key={x.at + x.title}>
            <Link href={x.href}>
              <b>{x.title}</b>
              <span>{x.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
