"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { worldFetch } from "@/hooks/use-world";
import { keyOf, PICKS, type Watch } from "@/lib/videos";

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
    /** One you just shared is in the guide at once, without waiting for the list to be made again. One the guide already had keeps its channel. */
    add: (video: Watch) =>
      qc.setQueryData<Watch[]>(KEY, (list = PICKS) => {
        const had = list.find((v) => keyOf(v) === keyOf(video));
        return [{ ...video, ...(had && { channel: had.channel, title: had.title, by: had.by }) }, ...list.filter((v) => v !== had)];
      }),
  };
}
