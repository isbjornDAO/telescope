"use client";

import { useEffect, useRef } from "react";
import { useWorldSession } from "@/hooks/use-world";

/** Proves the account is theirs, once for each account, so nobody is left half signed in. Google and email accounts see nothing of it. */
export function FinishSignIn() {
  const { address, isLoading, isSignedIn, signIn } = useWorldSession();
  const tried = useRef<string | null>(null);

  useEffect(() => {
    if (!address || isLoading || isSignedIn || tried.current === address) return;
    tried.current = address;
    signIn.mutate();
  }, [address, isLoading, isSignedIn, signIn]);

  return null;
}
