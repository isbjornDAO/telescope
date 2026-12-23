"use client";

import { useAccount } from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useWorldSession } from "@/hooks/use-world";

/** Ask for a wallet, then a signature, only when someone acts. Reading never needs either. */
export function useActAsMe() {
  const { isConnected } = useAccount();
  const { openConnectModal } = useConnectModal();
  const world = useWorldSession();
  return async () => {
    if (!isConnected) {
      openConnectModal?.();
      return false;
    }
    if (!world.isSignedIn) await world.signIn.mutateAsync();
    return true;
  };
}
