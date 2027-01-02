"use client";

import { useState, useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Gift, LogIn, LogOut, Pencil, User } from "lucide-react";
import { useIsMutating } from "@tanstack/react-query";
import { RetroPixelAvatar } from "@/components/retro-pixel-avatar";
import { useAccount } from "wagmi";
import { useUserStats } from "@/hooks/use-user-stats";
import Link from "next/link";
import { Address } from "viem";
import { clearWalletAddressCookie, setWalletAddressCookie } from "@/lib/cookies";
import { useSignIn } from "@/components/sign-in/context";
import { NameCard } from "@/components/sign-in/name-card";
import { SIGNING_IN, useWorldSession } from "@/hooks/use-world";

/**
 * Loading skeleton matching the exact footprint of the retro connection button.
 */
function ConnectButtonSkeleton({ isReconnecting = false }: { isReconnecting?: boolean }) {
  if (isReconnecting) {
    return (
      <div
        className={buttonVariants({ className: "select-none pointer-events-none opacity-85 animate-pulse sm:min-w-[150px] justify-between gap-2" })}
        aria-hidden="true"
      >
        <div className="h-5 w-5 rounded-full bg-white/30 shrink-0" />
        <div className="hidden h-3 w-20 rounded bg-white/25 sm:block" />
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-40" />
      </div>
    );
  }

  return (
    <div
      className={buttonVariants({ className: "select-none pointer-events-none opacity-90 animate-pulse min-w-[104px]" })}
      aria-hidden="true"
    >
      <LogIn className="w-4 h-4 shrink-0 opacity-80" />
      <span className="opacity-90">Sign in</span>
    </div>
  );
}

/** Whoever said "Not now" to picking a name, on this device. The menu still has it. */
const LATER = "telescope-name-later";

export const ConnectButton = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);
  const { open, leave, pending, label } = useSignIn();
  const world = useWorldSession();
  const signing = useIsMutating({ mutationKey: SIGNING_IN }) > 0;
  /** Null while the name card is closed, else what is in its box. */
  const [typed, setTyped] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  const { address, isConnected, status } = useAccount();
  const { data: userStats } = useUserStats(
    address as Address,
    isConnected
  );

  useEffect(() => {
    setHasMounted(true);
  }, []);

  // Set cookie when wallet connects
  useEffect(() => {
    if (address && isConnected) {
      setWalletAddressCookie(address);
    }
  }, [address, isConnected]);

  // New here: the card comes by itself, once.
  const unnamed = world.isSignedIn && world.me?.named === false ? world.me.address : undefined;
  useEffect(() => {
    if (unnamed && recall(LATER) !== unnamed) setTyped("");
    if (!unnamed) setTyped(null);
  }, [unnamed]);

  // Initial SSR or pre-hydration render: display static button skeleton immediately
  if (!hasMounted) {
    return <ConnectButtonSkeleton />;
  }

  // Wagmi is in the process of reconnecting previous session: show account skeleton
  if (status === "reconnecting" || (pending && !isConnected)) {
    return <ConnectButtonSkeleton isReconnecting={status === "reconnecting"} />;
  }

  if (!isConnected || !address) {
    return (
      <Button onClick={open} type="button">
        <LogIn className="w-4 h-4 shrink-0" />
        <span>Sign in</span>
      </Button>
    );
  }

  if (world.isLoading) return <ConnectButtonSkeleton isReconnecting />;
  if (signing) return <Button type="button" disabled>Signing in…</Button>;

  // Their wallet is here, but the signature that proves it did not come. One tap asks again; a no lets go of the wallet.
  if (!!world.me && !world.isSignedIn)
    return (
      <Button onClick={() => world.signIn.mutate(undefined, { onError: () => void leave().catch(() => undefined) })} type="button">
        <LogIn className="w-4 h-4 shrink-0" />
        <span>Sign in</span>
      </Button>
    );
  // The name they chose here comes first, then what they are called elsewhere.
  const chosen = world.me?.named === false ? null : world.me?.handle;
  const name = typed || chosen || userStats?.username || (unnamed ? "Pick a name" : label || `${address.slice(0, 6)}…${address.slice(-4)}`);

  const closeCard = () => {
    if (unnamed) keep(LATER, unnamed);
    setTyped(null);
    setAsked(false);
  };

  async function signOut() {
    await world.signOut.mutateAsync().catch(() => undefined);
    clearWalletAddressCookie();
    await leave();
  }

  return (
    <>
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          className="gap-2"
        >
          {/* The face rides on the button itself: the same face and ring as beside their posts.
              No level here. Trophies are the one rank; the points behind the old level are still kept. */}
          <span className="ringed" data-ring={world.me?.ring}>
            <RetroPixelAvatar face avatarUrl={userStats?.avatar ?? undefined} seed={world.me?.address || address} size={20} alt="" />
          </span>
          {/* The name stays at every width, a phone too. It is how they know it worked. */}
          <span className="account-name truncate">
            {name}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 flex-shrink-0 transition-transform ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="account-menu" onCloseAutoFocus={(e) => asked && e.preventDefault()}>
        {/* Straight to the page itself. Going by way of /profile drew two pages, one after the other. */}
        <DropdownMenuItem asChild><Link href={`/profile/${address}`} className="gap-2"><User aria-hidden="true" /> Your profile</Link></DropdownMenuItem>
        {world.isSignedIn && (
          <DropdownMenuItem
            onClick={() => {
              setAsked(true);
              setTyped(chosen ?? "");
            }}
            className="gap-2"
          >
            <Pencil aria-hidden="true" /> {chosen ? "Change your name" : "Pick a name"}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild><Link href="/shop" className="gap-2"><Gift aria-hidden="true" /> Spend your coins</Link></DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => signOut()}
          className="gap-2"
        >
          <LogOut aria-hidden="true" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {typed !== null && world.isSignedIn && <NameCard name={typed} onType={setTyped} onClose={closeCard} asked={asked} />}
    </>
  );
};

function recall(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function keep(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private windows may refuse. The card then comes back next time.
  }
}
