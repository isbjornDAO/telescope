"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";

let sent = false;

/**
 * Someone who has an account and arrives at the front door goes straight to the conversation, once.
 * After that the logo brings them here and they stay. `cameInAt` is the first page of this visit.
 */
export function StraightToCommunity({ cameInAt }: { cameInAt: string }) {
  const { isConnected } = useAccount();
  const router = useRouter();
  useEffect(() => {
    if (!isConnected || sent || cameInAt !== "/") return;
    sent = true;
    router.replace("/community");
  }, [isConnected, router, cameInAt]);
  return null;
}
