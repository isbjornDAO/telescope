"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { useCallback, useMemo, type ReactNode } from "react";
import { RainbowKitProvider, getDefaultConfig, lightTheme, useConnectModal, type Theme } from "@rainbow-me/rainbowkit";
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
import { WagmiProvider, createConfig, useAccount, useDisconnect, useSignMessage, type Config } from "wagmi";

import { env } from "@/env";
import { siteConfig } from "@/lib/site";
import { SignInContext, type SignIn } from "./context";
import { chains, storage, transports } from "./chains";
import { FinishSignIn } from "./finish";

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

/** The window looks like the rest of the site, and follows the time of day with it. */
const look: Theme = lightTheme({ borderRadius: "large", accentColor: "var(--link)", accentColorForeground: "var(--panel)" });
look.fonts.body = "inherit";
Object.assign(look.colors, {
  modalBackground: "var(--panel)",
  modalBorder: "var(--line)",
  modalText: "var(--ink)",
  modalTextDim: "var(--quiet)",
  modalTextSecondary: "var(--quiet)",
  menuItemBackground: "var(--sunk)",
  closeButton: "var(--quiet)",
  closeButtonBackground: "var(--sunk)",
  actionButtonSecondaryBackground: "var(--sunk)",
  generalBorder: "var(--line)",
  generalBorderDim: "var(--line)",
  profileForeground: "var(--sunk)",
  selectedOptionBorder: "var(--line)",
  downloadTopCardBackground: "var(--sunk)",
  downloadBottomCardBackground: "var(--panel)",
});

export default function WalletSignIn({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={client}>
        <RainbowKitProvider modalSize="compact" theme={look}>
          <Bridge>{children}</Bridge>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

function Bridge({ children }: { children: ReactNode }) {
  const { openConnectModal } = useConnectModal();
  const { isConnected } = useAccount();
  const { disconnectAsync } = useDisconnect();
  const { signMessageAsync } = useSignMessage();
  // A wallet that is here but not signed in is one state too many: a no to the signature lets go of the wallet.
  const letGo = useCallback(() => void disconnectAsync().catch(() => undefined), [disconnectAsync]);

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

  return (
    <SignInContext.Provider value={value}>
      {/* Picking a wallet and signing are one step to the person doing it. */}
      {isConnected && <FinishSignIn onNo={letGo} />}
      {children}
    </SignInContext.Provider>
  );
}
