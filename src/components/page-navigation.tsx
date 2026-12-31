"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Users,
  Layers,
  Calendar,
  Gift,
  ChevronDown,
  ShieldCheck,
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
 * Tabs: Stories, Community, Build (Projects · Research · Tournaments), Calendar, Shop.
 * There is no Home tab: the logo goes home.
 * Submenus open on hover and on keyboard focus.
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
      { href: "/community", label: "Everything" },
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
      { href: "/projects", label: "Projects" },
      { href: "/research", label: "Research" },
      { href: "/tournaments", label: "Tournaments" },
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
        {tabs.map(({ href, label, icon: Icon, match, submenu }, index) => {
          const active = match(pathname);
          const hasSubmenu = Boolean(submenu && submenu.length > 0);
          const isLast = index === tabs.length - 1;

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
                {hasSubmenu && (
                  <ChevronDown className="retro-subnav-chevron h-3 w-3" />
                )}
              </Link>

              {hasSubmenu && submenu && (
                <div
                  className={cn(
                    "retro-submenu",
                    isLast ? "right-0 left-auto" : "left-0"
                  )}
                >
                  <ul className="flex flex-col py-1">
                    {submenu.map((subItem) => (
                      <li key={subItem.href}>
                        <Link
                          href={subItem.href}
                          className="retro-submenu-item"
                        >
                          {subItem.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
