"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useAccount } from "wagmi";
import type { Address } from "viem";
import { buttonVariants } from "@/components/ui/button";
import { WorldGate } from "@/components/world/world-gate";
import { useAdminStatus } from "@/hooks/use-admin-status";

/** Says why, when the page behind it is not for this account. The server never sends the data either way. */
export function AdminWrapper({ children }: { children: ReactNode }) {
  return (
    <WorldGate message="Sign in with an admin account.">
      <AdminsOnly>{children}</AdminsOnly>
    </WorldGate>
  );
}

function AdminsOnly({ children }: { children: ReactNode }) {
  const { address, isConnected } = useAccount();
  const { data, isLoading } = useAdminStatus(address as Address, isConnected);
  if (isLoading) return <i className="waiting" aria-label="Checking your account" />;
  if (data?.isAdmin) return <>{children}</>;
  return (
    <div className="nothing">
      <p>This page is for admins, and your account is not one.</p>
      <Link href="/community" className={buttonVariants({ variant: "plain" })}>
        Back to Community
      </Link>
    </div>
  );
}
