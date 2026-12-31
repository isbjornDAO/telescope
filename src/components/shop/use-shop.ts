"use client";

import { useState } from "react";
import type { Address } from "viem";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { useSignIn } from "@/components/sign-in/context";
import { useToast } from "@/hooks/use-toast";
import { useUserStats } from "@/hooks/use-user-stats";
import { useWorldSession } from "@/hooks/use-world";
import { GOODS, type Good } from "@/lib/shop";

export interface Item extends Good {
  /** How many are left. Null until the shop has said so: then there is no number to show, and nothing to buy. */
  available: number | null;
  hasClaimed: boolean;
}

/** What the shop always sells, before anybody has counted it. */
const UNCOUNTED = GOODS.map((g): Item => ({ ...g, available: null, hasClaimed: false }));

/** What coins buy, your coins, and buying. */
export function useShop() {
  const { address, isConnected } = useAccount();
  const world = useWorldSession();
  const { open: connect } = useSignIn();
  const { toast } = useToast();
  const queries = useQueryClient();
  const stats = useUserStats(address as Address, isConnected);
  const [buying, setBuying] = useState<string | null>(null);

  const goods = useQuery({
    queryKey: ["rewards", address ?? null],
    queryFn: async (): Promise<Item[]> => {
      const res = await fetch(address ? `/api/rewards?address=${address}` : "/api/rewards");
      if (!res.ok) throw new Error("The shop did not load.");
      return res.json();
    },
    // Signing in asks again, for what is yours. What is left stays on screen meanwhile.
    placeholderData: (before) => before,
  });

  /** True once it is yours. */
  const buy = async (item: Item) => {
    if (!address) {
      connect();
      return false;
    }
    setBuying(item.id);
    try {
      if (!world.isLoading && !world.isSignedIn) await world.signIn.mutateAsync();
      const res = await fetch("/api/rewards/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardId: item.id }),
      });
      const answer = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(answer.error || "That did not go through. Try again.");
      toast({ title: `${item.name} is yours.` });
      return true;
    } catch (error) {
      toast({ title: "Not bought", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" });
      return false;
    } finally {
      await Promise.all([queries.invalidateQueries({ queryKey: ["rewards"] }), stats.refetch()]);
      setBuying(null);
    }
  };

  return {
    items: goods.data ?? UNCOUNTED,
    /** What did not load, if anything: the goods, or your coins. */
    failed: goods.isError || (isConnected && stats.isError),
    again: () => void Promise.all([goods.refetch(), isConnected && stats.refetch()]),
    signedIn: isConnected,
    /** Null until they are counted, and until it is known what you have already. */
    coins: isConnected && stats.data && !goods.isPlaceholderData ? stats.data.coins : null,
    buying,
    buy,
  };
}
