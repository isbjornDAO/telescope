"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { PrivyProvider, useLogin, usePrivy, useSignMessage as usePrivySignMessage, useWallets } from "@privy-io/react-auth";
import { WagmiProvider, createConfig } from "@privy-io/wagmi";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useAccount, useDisconnect, useSignMessage } from "wagmi";
import { avalanche } from "wagmi/chains";

import { useWorldSession } from "@/hooks/use-world";
import { SignInContext, type SignIn } from "./context";
import { chains, storage, transports } from "./chains";

const config = createConfig({ chains, transports, storage, ssr: true });

/**
 * Google, email or a wallet.
 *
 * Someone who uses Google or email gets an address made for them, so posting,
 * voting and profiles work the same for everyone and nobody has to know what a
 * wallet is.
 */
export default function PrivySignIn({
  appId,
  client,
  children,
}: {
  appId: string;
  client: QueryClient;
  children: ReactNode;
}) {
  const { resolvedTheme } = useTheme();

  return (
    <PrivyProvider
      appId={appId}
      config={{
        loginMethods: ["google", "email", "wallet"],
        appearance: {
          theme: resolvedTheme === "dark" ? "dark" : "light",
          accentColor: "#1f5f99",
          landingHeader: "Join Telescope",
          showWalletLoginFirst: false,
          walletChainType: "ethereum-only",
        },
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
        defaultChain: avalanche,
        supportedChains: [...chains],
      }}
    >
      <QueryClientProvider client={client}>
        <WagmiProvider config={config}>
          <Bridge>{children}</Bridge>
        </WagmiProvider>
      </QueryClientProvider>
    </PrivyProvider>
  );
}

function Bridge({ children }: { children: ReactNode }) {
  const { ready, authenticated, user, logout } = usePrivy();
  const { login } = useLogin();
  const { ready: walletsReady, wallets } = useWallets();
  const { address, isConnected } = useAccount();
  const { disconnectAsync } = useDisconnect();
  const { signMessageAsync } = useSignMessage();
  const { signMessage: signQuietly } = usePrivySignMessage();

  const silent = wallets.some(
    (w) => w.walletClientType === "privy" && w.address.toLowerCase() === address?.toLowerCase()
  );
  const label = user?.google?.name ?? user?.email?.address.split("@")[0] ?? null;

  const value = useMemo<SignIn>(
    () => ({
      open: async () => {
        // Signed in to Privy but the wallet behind it is gone: start again.
        if (authenticated) await logout();
        login();
      },
      leave: async () => {
        await disconnectAsync().catch(() => undefined);
        await logout();
      },
      signMessage: async (message) => {
        if (!silent) return signMessageAsync({ message });
        const { signature } = await signQuietly({ message }, { uiOptions: { showWalletUIs: false }, address });
        return signature;
      },
      pending: !ready || (authenticated && !walletsReady),
      label,
    }),
    [ready, authenticated, walletsReady, logout, login, disconnectAsync, signMessageAsync, signQuietly, silent, address, label]
  );

  return (
    <SignInContext.Provider value={value}>
      {silent && isConnected && <QuietSession />}
      {children}
    </SignInContext.Provider>
  );
}

/** Google and email accounts have nothing to approve, so finish signing in for them. */
function QuietSession() {
  const { address, isLoading, isSignedIn, signIn } = useWorldSession();
  const tried = useRef<string | null>(null);

  useEffect(() => {
    if (!address || isLoading || isSignedIn || tried.current === address) return;
    tried.current = address;
    signIn.mutate();
  }, [address, isLoading, isSignedIn, signIn]);

  return null;
}
