"use client";

import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { useSignIn } from "@/components/sign-in/context";
import type { Ring } from "@/lib/trophies";

export class WorldApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function worldFetch<T = unknown>(
  url: string,
  init?: { method?: string; body?: unknown; headers?: Record<string, string> }
): Promise<T> {
  const res = await fetch(url, {
    method: init?.method ?? "GET",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    credentials: "same-origin",
    cache: "no-store",
  }).catch(() => {
    // The browser says "Failed to fetch" here, which tells nobody what to do.
    throw new WorldApiError("No connection. Check your internet and try again.", 503);
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new WorldApiError((data as { error?: string }).error || "That did not work. Try again.", res.status);
  return data as T;
}

export function useWorldQuery<T>(key: unknown[], url: string | null, options?: Partial<UseQueryOptions<T>>) {
  return useQuery<T>({
    queryKey: ["world", ...key],
    queryFn: () => worldFetch<T>(url as string),
    enabled: !!url && (options?.enabled ?? true),
    staleTime: 10_000,
    // "Not here" and "not yours" are answers. Asking again only keeps people waiting.
    retry: (times, error) => times < 2 && !(error instanceof WorldApiError && error.status < 500),
    ...options,
  });
}

export interface WorldMe {
  signedIn: boolean;
  address?: string;
  handle?: string | null;
  name?: string;
  /** False until they have picked a name of their own. */
  named?: boolean;
  nodeType?: "NODE" | "ANCHOR" | "ELDER";
  trustScore?: number;
  standing?: number;
  faction?: { name: string; slug: string } | null;
  region?: { name: string; slug: string } | null;
  isAdmin?: boolean;
  /** The project this person was checked to work for. */
  verifiedTeam?: string | null;
  /** Round their own picture where they write: blue once verified, else their best medal. */
  ring?: Ring;
  isElder?: boolean;
  scoutBudget?: { remaining: number; dailyRemaining: number; perSeason: number; used: number; extra: number };
  pendingOffers?: number;
  pendingReviews?: number;
  seasonNumber?: number | null;
}

export const SIGNING_IN = ["sign-in"];

/** One signature proves the wallet and nothing else. Session lives in an httpOnly cookie. */
export function useWorldSession() {
  const { address, isConnected } = useAccount();
  const { signMessage } = useSignIn();
  const qc = useQueryClient();

  const me = useQuery<WorldMe>({
    queryKey: ["world", "me"],
    queryFn: () => worldFetch<WorldMe>("/api/world/auth/me"),
    staleTime: 15_000,
  });

  const signedInAs = me.data?.signedIn ? me.data.address ?? null : null;
  const mismatch = !!signedInAs && !!address && signedInAs.toLowerCase() !== address.toLowerCase();

  const signIn = useMutation({
    mutationKey: SIGNING_IN,
    mutationFn: async () => {
      if (!address) throw new WorldApiError("Sign in first.", 400);
      const { message } = await worldFetch<{ message: string }>(`/api/world/auth/nonce?address=${address}`);
      const signature = await signMessage(message);
      await worldFetch("/api/world/auth/verify", { method: "POST", body: { address, message, signature } });
      await qc.invalidateQueries({ queryKey: ["world"] });
    },
  });

  const signOut = useMutation({
    mutationFn: async () => {
      await worldFetch("/api/world/auth/signout", { method: "POST" });
      await qc.invalidateQueries({ queryKey: ["world"] });
    },
  });

  return {
    me: me.data,
    isLoading: me.isLoading,
    isConnected,
    address,
    isSignedIn: !!me.data?.signedIn && !mismatch,
    mismatch,
    signIn,
    signOut,
    refresh: () => qc.invalidateQueries({ queryKey: ["world"] }),
  };
}

export function useWorldMutation<TIn, TOut = unknown>(fn: (input: TIn) => Promise<TOut>, invalidate: unknown[][] = [["world"]]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      for (const key of invalidate) await qc.invalidateQueries({ queryKey: key });
    },
  });
}

/** Changes your own account. A new name shows everywhere at once: the top corner first, then every post. */
export function useSaveMe() {
  const qc = useQueryClient();
  return async (body: Record<string, unknown>) => {
    const saved = await worldFetch<{ handle: string | null; named: boolean }>("/api/world/me", { method: "PATCH", body });
    // An answer still on its way would bring the old name back.
    await qc.cancelQueries({ queryKey: ["world", "me"] });
    qc.setQueryData<WorldMe>(["world", "me"], (me) => me && { ...me, handle: saved.handle, name: saved.handle ?? me.name, named: saved.named });
    void qc.invalidateQueries({ queryKey: ["world"] });
    void qc.invalidateQueries({ queryKey: ["forum"] });
    return saved;
  };
}
