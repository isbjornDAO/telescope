"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";

/** The landing page is for people who are new. Everyone else came to talk. */
export function StraightToCommunity() {
  const { isConnected } = useAccount();
  const router = useRouter();
  useEffect(() => {
    if (isConnected) router.replace("/community");
  }, [isConnected, router]);
  return null;
}
