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
  available: number;
  hasClaimed: boolean;
}

/** What is for sale, your coins, and buying. Every shop layout uses this. */
export function useShop() {
  const { address, isConnected } = useAccount();
  const world = useWorldSession();
  const { open: connect } = useSignIn();
  const { toast } = useToast();
  const queries = useQueryClient();
  const { data: stats, refetch: recount } = useUserStats(address as Address, isConnected);
  const [buying, setBuying] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["rewards", address ?? null],
    queryFn: async (): Promise<Item[]> => {
      const res = await fetch(address ? `/api/rewards?address=${address}` : "/api/rewards");
      if (!res.ok) throw new Error("The shop did not load.");
      return res.json();
    },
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
      await Promise.all([queries.invalidateQueries({ queryKey: ["rewards"] }), recount()]);
      return true;
    } catch (error) {
      toast({ title: "Not bought", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" });
      return false;
    } finally {
      setBuying(null);
    }
  };

  return {
    items: data?.length ? data : GOODS.map((g): Item => ({ ...g, available: g.totalAvailable, hasClaimed: false })),
    signedIn: isConnected,
    coins: isConnected && stats ? stats.coins : null,
    buying,
    buy,
  };
}
