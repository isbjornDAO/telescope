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
    <section className="lost">
      <h1 className="page-title">Admin</h1>
      <AdminWrapper>
        <RefreshOnce />
      </AdminWrapper>
    </section>
  );
}

function RefreshOnce() {
  const router = useRouter();
  useEffect(() => {
    router.refresh();
  }, [router]);
  return <i className="waiting" aria-label="Loading" />;
}
