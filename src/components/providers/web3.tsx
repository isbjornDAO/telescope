"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { QueryClient } from "@tanstack/react-query";
import { SessionProvider } from "next-auth/react";
import { env } from "@/env";

// Only the one in use is downloaded.
const PrivySignIn = dynamic(() => import("@/components/sign-in/privy-sign-in"));
const WalletSignIn = dynamic(() => import("@/components/sign-in/wallet-sign-in"));

const TrySignIn = dynamic(() => import("@/components/sign-in/try-sign-in")); // TEMPORARY

const privyAppId = env.NEXT_PUBLIC_PRIVY_APP_ID;

export function Web3Provider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 60 * 1000, refetchOnWindowFocus: false } },
      })
  );

  const [trying, setTrying] = useState(false); // TEMPORARY
  useEffect(() => setTrying(process.env.NEXT_PUBLIC_VERCEL_ENV === "preview" && !!sessionStorage.getItem("try")), []);

  return (
    <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
      {trying ? <TrySignIn client={client}>{children}</TrySignIn> : privyAppId ? (
        <PrivySignIn appId={privyAppId} client={client}>
          {children}
        </PrivySignIn>
      ) : (
        <WalletSignIn client={client}>{children}</WalletSignIn>
      )}
    </SessionProvider>
  );
}
