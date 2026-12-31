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
import { ChevronDown, Gift, LogIn, LogOut, User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAccount } from "wagmi";
import { useUserStats } from "@/hooks/use-user-stats";
import { useUserDiscord } from "@/hooks/use-user-discord";
import Link from "next/link";
import { Address } from "viem";
import { clearWalletAddressCookie, setWalletAddressCookie } from "@/lib/cookies";
import { useSignIn } from "@/components/sign-in/context";
import { useWorldSession } from "@/hooks/use-world";
import { getXpProgress } from "@/lib/xp";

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
        <div className="h-5 w-5 rounded-[3px] bg-white/30 shrink-0" />
        <div className="hidden h-3 w-20 rounded bg-white/25 sm:block" />
        <div className="w-8 h-4 rounded bg-black/15 shrink-0" />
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
      <span className="opacity-90">Connect</span>
    </div>
  );
}

export const ConnectButton = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);
  const { open, leave, pending, label } = useSignIn();
  const world = useWorldSession();
  const { address, isConnected, status } = useAccount();
  const { data: userStats, isLoading: isUserStatsLoading } = useUserStats(
    address as Address,
    isConnected
  );
  const { data: discordUser } = useUserDiscord(userStats?.discordId || "");

  useEffect(() => {
    setHasMounted(true);
  }, []);

  // Set cookie when wallet connects
  useEffect(() => {
    if (address && isConnected) {
      setWalletAddressCookie(address);
    }
  }, [address, isConnected]);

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
        <span>Connect</span>
      </Button>
    );
  }

  const account = {
    level: userStats?.level || 1,
    xp: userStats?.xp || 0,
    xpForNextLevel: userStats?.xpForNextLevel || 10,
    progress: userStats?.progress || getXpProgress(userStats?.xp || 0),
  };
  // The name they chose here comes first, then what they are called elsewhere.
  const name = world.me?.handle || discordUser?.username || userStats?.username || label || `${address.slice(0, 6)}…${address.slice(-4)}`;

  async function signOut() {
    await world.signOut.mutateAsync().catch(() => undefined);
    clearWalletAddressCookie();
    await leave();
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          className="gap-2"
        >
          {/* Face and level ride on the button itself */}
          <Avatar className="h-5 w-5 flex-shrink-0 rounded-[3px] ring-1 ring-black/10">
            <AvatarImage src={discordUser?.avatar_url} alt="" className="rounded-[3px]" />
            <AvatarFallback className="bg-white/30 text-white rounded-[3px]">
              <User className="h-3 w-3" />
            </AvatarFallback>
          </Avatar>
          {/* The name is the first thing to go when the header
              runs out of room on a phone; the face still says who
              this is. */}
          <span className="account-name hidden sm:inline max-w-[6rem] truncate">
            {name}
          </span>
          <span className="account-level">
            {isUserStatsLoading && !userStats ? (
              <span className="inline-block w-6 h-2.5 bg-white/30 animate-pulse rounded" />
            ) : (
              `Lv ${account.level}`
            )}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 flex-shrink-0 transition-transform ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="account-menu">
        <DropdownMenuItem className="flex flex-col items-start">
          <span className="font-medium">
            Level {account.level}
          </span>
          <div className="level-line">
            <div
              style={{
                width: `${
                  ((account.progress?.currentProgress || 0) /
                    (account.progress?.totalNeeded || 21)) *
                  100
                }%`,
              }}
            />
          </div>
          <span className="fine">{account.xp} of {account.xpForNextLevel} points to the next</span>
        </DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/profile" className="gap-2"><User aria-hidden="true" /> Your profile</Link></DropdownMenuItem>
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
  );
};
