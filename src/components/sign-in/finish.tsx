"use client";

import { useEffect, useRef } from "react";
import { useWorldSession } from "@/hooks/use-world";

/**
 * Proves the account is theirs, by itself, so nobody is left half signed in: right after they pick a wallet, and on a
 * later visit when the wallet is here but the site no longer knows them. A no signs them out (`onNo`), so the Sign in
 * button starts again from the beginning. Google and email accounts see nothing of it.
 */
export function FinishSignIn({ onNo }: { onNo?: () => void }) {
  const { address, me, isSignedIn, signIn } = useWorldSession();
  const tried = useRef<string | null>(null);
  // Only once the site has answered who they are: a lost connection must not ask a signed-in person to sign again.
  const known = !!me;

  useEffect(() => {
    if (!address || !known || isSignedIn || tried.current === address) return;
    tried.current = address;
    signIn.mutate(undefined, { onError: onNo });
  }, [address, known, isSignedIn, signIn, onNo]);

  return null;
}
