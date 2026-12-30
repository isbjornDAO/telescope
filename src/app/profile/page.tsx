"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
export default function Profile() {
  const { address, isConnected, status } = useAccount();
  const router = useRouter();

  useEffect(() => {
    if (status === "connecting" || status === "reconnecting") {
      return;
    }
    if (isConnected && address) {
      router.replace(`/profile/${address}`);
    } else if (status === "disconnected") {
      router.replace("/");
    }
  }, [isConnected, status, router, address]);

  return <i className="waiting" aria-label="Opening your profile" />;
}
