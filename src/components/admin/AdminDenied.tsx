"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AdminWrapper } from "@/components/admin/AdminWrapper";

/**
 * What the server renders in place of admin data. AdminWrapper explains why.
 * If the browser has since signed in as an admin, ask the server again.
 */
export function AdminDenied() {
  return (
    <AdminWrapper>
      <RefreshOnce />
    </AdminWrapper>
  );
}

function RefreshOnce() {
  const router = useRouter();
  useEffect(() => {
    router.refresh();
  }, [router]);
  return <p className="py-16 text-center text-xs text-muted-foreground">Loading admin data...</p>;
}
