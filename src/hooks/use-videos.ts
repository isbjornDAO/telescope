"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { worldFetch } from "@/hooks/use-world";
import { PICKS, type Watch } from "@/lib/videos";

const KEY = ["videos"];

/** Everything there is to watch. Without an answer, Telescope's own picks still fill the guide. */
export function useVideos() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: KEY,
    queryFn: async () => (await worldFetch<{ videos: Watch[] }>("/api/videos")).videos,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: false,
  });
  return {
    videos: data ?? PICKS,
    isLoading,
    /** One you just shared is in the guide at once, without waiting for the list to be made again. */
    add: (video: Watch) => qc.setQueryData<Watch[]>(KEY, (list) => [video, ...(list ?? PICKS).filter((v) => v.url !== video.url)]),
  };
}
