"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePublicTeams } from "@/hooks/use-forum";

/** The way to an organisation's page. Just the words while it has not agreed to be public here. */
export function OrgLink({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  return usePublicTeams().includes(id) ? <Link href={`/organisations/${id}`} className={className}>{children}</Link> : <span className={className}>{children}</span>;
}
