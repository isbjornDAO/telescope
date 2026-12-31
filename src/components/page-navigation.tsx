"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Users,
  Layers,
  Boxes,
  Calendar,
  FlaskConical,
  Gift,
  ShieldCheck,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccount } from "wagmi";
import { Address } from "viem";
import { useOnAir } from "@/hooks/use-happenings";
import { useAdminStatus } from "@/hooks/use-admin-status";

export interface SubmenuItem {
  href: string;
  label: string;
  icon?: LucideIcon;
  /** Shown in grey: there, but not the main thing yet. */
  quiet?: boolean;
  /** Not open yet: grey, with a lock, and not a link. */
  locked?: boolean;
}

export interface TabItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badgeColor: string;
  textColor: string;
  match: (p: string) => boolean;
  submenu?: SubmenuItem[];
}

/**
 * Tabs: Stories, Community, Build (Projects · Tournaments · Research), Calendar, Shop.
 * There is no Home tab: the logo goes home.
 * The bar has no drop-downs: each page carries its own tabs. `submenu` fills the phone menu, and the tabs on the Build pages.
 */
export const TABS: TabItem[] = [
  {
    href: "/stories",
    label: "Stories",
    icon: BookOpen,
    badgeColor: "bg-[#40586F]",
    textColor: "text-[#40586F] dark:text-[#8cb7df]",
    match: (p: string) => p.startsWith("/stories"),
  },
  {
    href: "/community",
    label: "Community",
    icon: Users,
    badgeColor: "bg-[#40586F]",
    textColor: "text-[#40586F] dark:text-[#8cb7df]",
    match: (p: string) => p.startsWith("/community") || p.startsWith("/forum") || p.startsWith("/organisations"),
    submenu: [
      { href: "/community", label: "All posts" },
      { href: "/community/organisations", label: "Organisations" },
      { href: "/community?board=gen", label: "General" },
      { href: "/community?board=energy", label: "Energy" },
      { href: "/community?board=oceans", label: "Oceans" },
      { href: "/community?board=forests", label: "Forests & Land" },
      { href: "/community?board=air", label: "Air & Carbon" },
      { href: "/community?board=wildlife", label: "Wildlife" },
      { href: "/community?board=tech", label: "Tech & Data" },
    ],
  },
  {
    href: "/projects",
    label: "Build",
    icon: Layers,
    badgeColor: "bg-[#2689BF]",
    textColor: "text-[#2689BF] dark:text-[#52aae0]",
    match: (p: string) =>
      p.startsWith("/research") ||
      p.startsWith("/projects") ||
      p.startsWith("/tournaments") ||
      p.startsWith("/entries") ||
      p.startsWith("/rounds"),
    submenu: [
      { href: "/projects", label: "Projects", icon: Boxes },
      { href: "/tournaments", label: "Tournaments", icon: Trophy, quiet: true },
      { href: "/research", label: "Research", icon: FlaskConical, locked: true },
    ],
  },
  {
    href: "/calendar",
    label: "Calendar",
    icon: Calendar,
    badgeColor: "bg-[#833F96]",
    textColor: "text-[#833F96] dark:text-[#ce85e4]",
    match: (p: string) => p.startsWith("/calendar"),
  },
  {
    href: "/shop",
    label: "Shop",
    icon: Gift,
    badgeColor: "bg-[#54C301]",
    textColor: "text-[#47a601] dark:text-[#8ae446]",
    match: (p: string) => p.startsWith("/shop"),
  },
];

export const ADMIN_TAB: TabItem = {
  href: "/admin",
  label: "Admin",
  icon: ShieldCheck,
  badgeColor: "bg-[#D9383A]",
  textColor: "text-[#D9383A] dark:text-[#ff6b6d]",
  match: (p: string) => p.startsWith("/admin"),
  submenu: [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/projects", label: "Projects" },
    { href: "/admin/claims", label: "Claims" },
    { href: "/admin/flags", label: "Flagged posts" },
  ],
};

export const BUILD_TABS = TABS.find((t) => t.label === "Build")!.submenu!;

/** The tabs this person sees. */
export const tabsFor = (isAdmin?: boolean) => [...TABS, ...(isAdmin ? [ADMIN_TAB] : [])];

/** Shows on the Calendar tab while something is live. */
export function OnAir() {
  return useOnAir() ? <i className="on-air"><span className="sr-only">Live now</span></i> : null;
}

export function PageNavigation() {
  const pathname = usePathname() ?? "/";
  const { address, isConnected } = useAccount();
  const { data: adminData } = useAdminStatus(address as Address, isConnected);

  const tabs = tabsFor(adminData?.isAdmin);

  return (
    <nav className="top-nav" aria-label="Main">
      <ul className="top-nav-list">
        {tabs.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);

          return (
            <li
              key={href}
              className="retro-subnav-wrapper relative h-full flex items-center"
            >
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "retro-subnav-item group h-full",
                  active && "active"
                )}
              >
                <Icon className="tab-icon" aria-hidden="true" />
                <span>{label}</span>
                {href === "/calendar" && <OnAir />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
