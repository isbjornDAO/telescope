"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const SECTIONS = [
  { href: "/projects", label: "Projects", also: [] },
  { href: "/research", label: "Research", also: [], soon: true },
  { href: "/tournaments", label: "Tournaments", also: ["/entries", "/rounds"] },
];

/** The three Build pages share one row of tabs, so any of them is one tap away. */
export function BuildTabs() {
  const pathname = usePathname() ?? "";
  return (
    <nav className="page-tabs" aria-label="Build">
      {SECTIONS.map(({ href, label, also, soon }) => (
        <Link key={href} href={href} aria-current={[href, ...also].some((p) => pathname.startsWith(p)) ? "page" : undefined}>
          {label}
          {soon && <small>Soon</small>}
        </Link>
      ))}
    </nav>
  );
}

/** The tabs already say which page this is, so its name is only read out loud. */
export function BuildPageShell({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="build">
      <h1 className="sr-only">{title}</h1>
      <div className="page-bar">
        <BuildTabs />
        {actions}
      </div>
      {children}
    </div>
  );
}
