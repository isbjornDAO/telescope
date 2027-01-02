"use client";

import { useQuery } from "@tanstack/react-query";
import { worldFetch } from "@/hooks/use-world";
import { PICKS, type Watch } from "@/lib/videos";

/** The videos people shared, and Telescope's own picks. */
export function useVideos() {
  const { data, isLoading } = useQuery({
    queryKey: ["videos"],
    queryFn: async () => (await worldFetch<{ videos: Watch[] }>("/api/videos")).videos,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: false,
  });
  return { videos: data ?? PICKS, isLoading };
}
