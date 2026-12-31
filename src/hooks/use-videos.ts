"use client";

import { useQuery } from "@tanstack/react-query";
import { worldFetch } from "@/hooks/use-world";
import type { VideoView } from "@/lib/videos";

/** Everything there is to watch. Asked again when somebody posts, because its key starts with "forum". */
export const useVideos = () =>
  useQuery({
    queryKey: ["forum", "videos"],
    queryFn: async () => (await worldFetch<{ videos: VideoView[] }>("/api/videos")).videos,
    staleTime: 60_000,
    retry: 1,
  });
