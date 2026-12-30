"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { useMemo, type ReactNode } from "react";
import { RainbowKitProvider, darkTheme, getDefaultConfig, useConnectModal } from "@rainbow-me/rainbowkit";
import {
  argentWallet,
  coinbaseWallet,
  coreWallet,
  ledgerWallet,
  metaMaskWallet,
  rainbowWallet,
  trustWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { WagmiProvider, createConfig, useDisconnect, useSignMessage, type Config } from "wagmi";

import { env } from "@/env";
import { siteConfig } from "@/lib/site";
import { SignInContext, type SignIn } from "./context";
import { chains, storage, transports } from "./chains";

/** Wallets only. Used until the site has a Privy key. */
function buildConfig(): Config {
  const projectId = env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID;
  if (!projectId) return createConfig({ chains, transports, storage, ssr: true });

  return getDefaultConfig({
    appName: siteConfig.name,
    projectId,
    wallets: [
      { groupName: "Most used", wallets: [coreWallet, metaMaskWallet, rainbowWallet] },
      { groupName: "Other", wallets: [coinbaseWallet, argentWallet, trustWallet, ledgerWallet] },
    ],
    chains,
    transports,
    storage,
    ssr: true,
  });
}

const config = buildConfig();

export default function WalletSignIn({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={client}>
        <RainbowKitProvider modalSize="compact" theme={darkTheme()}>
          <Bridge>{children}</Bridge>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

function Bridge({ children }: { children: ReactNode }) {
  const { openConnectModal } = useConnectModal();
  const { disconnectAsync } = useDisconnect();
  const { signMessageAsync } = useSignMessage();

  const value = useMemo<SignIn>(
    () => ({
      open: () => openConnectModal?.(),
      leave: async () => {
        await disconnectAsync();
      },
      signMessage: (message) => signMessageAsync({ message }),
      pending: false,
      label: null,
    }),
    [openConnectModal, disconnectAsync, signMessageAsync]
  );

  return <SignInContext.Provider value={value}>{children}</SignInContext.Provider>;
}
