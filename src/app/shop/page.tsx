"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Address } from "viem";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { Button, buttonVariants } from "@/components/ui/button";
import { useSignIn } from "@/components/sign-in/context";
import { useToast } from "@/hooks/use-toast";
import { useUserStats } from "@/hooks/use-user-stats";
import { useWorldSession } from "@/hooks/use-world";
import { GOODS } from "@/lib/shop";

interface Reward {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  nftCollectionUrl: string;
  xpRequired: number;
  totalAvailable: number;
  available: number;
  hasClaimed: boolean;
}

const count = (n: number, one: string) => `${n.toLocaleString("en-GB")} ${one}${n === 1 ? "" : "s"}`;

export default function ShopPage() {
  const { address, isConnected } = useAccount();
  const world = useWorldSession();
  const { open: connect } = useSignIn();
  const { toast } = useToast();
  const queries = useQueryClient();
  const { data: stats, refetch: refetchStats } = useUserStats(address as Address, isConnected);
  const [buying, setBuying] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["rewards", address ?? null],
    queryFn: async (): Promise<Reward[]> => {
      const res = await fetch(address ? `/api/rewards?address=${address}` : "/api/rewards");
      if (!res.ok) throw new Error("The shop did not load.");
      return res.json();
    },
  });
  const coins = stats?.coins ?? 0;
  const things = data?.length ? data : GOODS.map((g) => ({ ...g, available: g.totalAvailable, hasClaimed: false }));

  const buy = async (reward: Reward) => {
    if (!address) return connect();
    setBuying(reward.id);
    try {
      if (!world.isLoading && !world.isSignedIn) await world.signIn.mutateAsync();
      const res = await fetch("/api/rewards/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: address, rewardId: reward.id }),
      });
      const answer = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(answer.error || "That did not go through. Try again.");
      toast({ title: `${reward.name} is yours.` });
      await Promise.all([queries.invalidateQueries({ queryKey: ["rewards"] }), refetchStats()]);
    } catch (error) {
      toast({ title: "Not bought", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" });
    } finally {
      setBuying(null);
    }
  };

  return (
    <div>
      <h1 className="sr-only">Shop</h1>
      <div className="page-bar">
        <p>Earn coins by posting. <Link href="/community">Go to Community</Link></p>
        {stats && <p className="coins"><b>{coins.toLocaleString("en-GB")}</b> {coins === 1 ? "coin" : "coins"}</p>}
      </div>
        <ul className="shelf">
          {things.map((r) => {
            const short = r.xpRequired - coins;
            return (
              <li key={r.id}>
                {r.imageUrl && <Image src={r.imageUrl} alt="" width={480} height={480} />}
                <h2>{r.name}</h2>
                <p>{r.description}</p>
                {r.nftCollectionUrl && r.nftCollectionUrl !== "#" && <a href={r.nftCollectionUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "link" })}>See the collection</a>}
                <footer>
                  <span>
                    <b>{count(r.xpRequired, "coin")}</b>
                    <small>{r.available} of {r.totalAvailable} left</small>
                  </span>
                  <Button
                    type="button"
                    
                    onClick={() => buy(r)}
                    disabled={buying === r.id || r.hasClaimed || r.available < 1 || (isConnected && short > 0)}
                  >
                    {buying === r.id ? "One moment…" : r.hasClaimed ? "Yours" : r.available < 1 ? "Sold out" : !isConnected ? "Buy" : short > 0 ? `${short.toLocaleString("en-GB")} more to go` : "Buy"}
                  </Button>
                </footer>
              </li>
            );
          })}
        </ul>
    </div>
  );
}
