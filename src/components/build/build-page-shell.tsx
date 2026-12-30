"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PageHead } from "@/components/page-head";

const SECTIONS = [
  { href: "/projects", label: "Projects", also: [] },
  { href: "/research", label: "Research", also: [] },
  { href: "/tournaments", label: "Tournaments", also: ["/entries", "/rounds"] },
];

/** The three Build pages share one row of tabs, so any of them is one tap away. */
export function BuildTabs() {
  const pathname = usePathname() ?? "";
  return (
    <nav className="page-tabs" aria-label="Build">
      {SECTIONS.map(({ href, label, also }) => (
        <Link key={href} href={href} aria-current={[href, ...also].some((p) => pathname.startsWith(p)) ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function BuildPageShell({ title, description, actions, children }: { title: string; description: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="build">
      <PageHead title={title} line={description}>{actions}</PageHead>
      <BuildTabs />
      {children}
    </div>
  );
}
