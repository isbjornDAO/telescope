"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { BUILD_TABS } from "@/components/page-navigation";

/** Tournament entries and rounds have pages of their own. */
const ALSO: Record<string, string[]> = { "/tournaments": ["/entries", "/rounds"] };

/** The Build pages share one row of tabs, so any of them is one tap away. */
export function BuildTabs() {
  const pathname = usePathname() ?? "";
  return (
    <nav className="page-tabs" aria-label="Build">
      {BUILD_TABS.map(({ href, label, icon: Icon, quiet, locked }) =>
        locked ? (
          <span key={href} data-locked="">
            {Icon && <Icon aria-hidden="true" />} {label}
            <Lock aria-hidden="true" />
            <span className="sr-only">, not open yet</span>
          </span>
        ) : (
          <Link key={href} href={href} data-quiet={quiet || undefined} aria-current={[href, ...(ALSO[href] ?? [])].some((p) => pathname.startsWith(p)) ? "page" : undefined}>
            {Icon && <Icon aria-hidden="true" />} {label}
          </Link>
        ),
      )}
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
