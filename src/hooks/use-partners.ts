"use client";

import { useQuery } from "@tanstack/react-query";
import { isLiveSite } from "@/lib/live-site";
import { EVERY_TEAM, OURS } from "@/lib/partners";

async function official(): Promise<{ teams: string[]; agreed: string[] }> {
  const res = await fetch("/api/forum/official");
  if (!res.ok) throw new Error("The list of organisations did not load.");
  return res.json();
}

const useOfficial = () => useQuery({ queryKey: ["forum", "official"], queryFn: official, staleTime: 60_000, retry: false });

/** Organisations with a verified person here. Only these get the organisation tick. */
export const useConfirmed = () => useOfficial().data?.teams;

/** Organisations that agreed to be public here, by their ids. Nothing until the server answers. */
export const useAgreed = () => useOfficial().data?.agreed;

/** The organisations to show: all of them on a preview. On the live site our own, and the rest once they agreed. */
export function usePublicTeams(): string[] {
  const agreed = useAgreed();
  return isLiveSite() ? agreed ?? OURS : EVERY_TEAM;
}
