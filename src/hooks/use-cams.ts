"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { worldFetch } from "@/hooks/use-world";
import { CAMS, type Cam } from "@/lib/cams";

/** The live channels. One whose video has been taken down leaves the guide; without an answer they all stay. */
export function useCams(): Cam[] {
  const { data: gone } = useQuery({
    queryKey: ["cams"],
    queryFn: async () => (await worldFetch<{ gone: string[] }>("/api/cams")).gone,
    staleTime: 5 * 60_000,
    retry: false,
  });
  return useMemo(() => CAMS.filter((c) => !gone?.includes(c.id)), [gone]);
}
