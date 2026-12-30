"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Users,
  Vote,
  Layers,
  Calendar,
  Gift,
  ChevronDown,
  Search,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccount } from "wagmi";
import { Address } from "viem";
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
 * Tabs: Home (Stories), Community (People · Organisations), Build (Research · Projects · Tournaments), Vote, Calendar, Shop.
 * Submenus open on hover and on keyboard focus.
 */
export const TABS: TabItem[] = [
  {
    href: "/",
    label: "Home",
    icon: Home,
    badgeColor: "bg-[#40586F]",
    textColor: "text-[#40586F] dark:text-[#8cb7df]",
    match: (p: string) => p === "/" || p.startsWith("/stories"),
    submenu: [
      { href: "/", label: "Home" },
      { href: "/stories", label: "Stories" },
    ],
  },
  {
    href: "/community",
    label: "Community",
    icon: Users,
    badgeColor: "bg-[#40586F]",
    textColor: "text-[#40586F] dark:text-[#8cb7df]",
    match: (p: string) => p.startsWith("/community") || p.startsWith("/forum") || p.startsWith("/organisations"),
    submenu: [
      { href: "/community", label: "People" },
      { href: "/community/organisations", label: "Organisations" },
      { href: "/forum/gen", label: "General" },
      { href: "/forum/energy", label: "Energy" },
      { href: "/forum/oceans", label: "Oceans" },
      { href: "/forum/forests", label: "Forests & Land" },
      { href: "/forum/air", label: "Air & Carbon" },
      { href: "/forum/wildlife", label: "Wildlife" },
      { href: "/forum/tech", label: "Tech & Data" },
    ],
  },
  {
    href: "/research",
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
      { href: "/research", label: "Research" },
      { href: "/projects", label: "Projects" },
      { href: "/tournaments", label: "Tournaments" },
    ],
  },
  {
    href: "/vote",
    label: "Vote",
    icon: Vote,
    badgeColor: "bg-[#2689BF]",
    textColor: "text-[#2689BF] dark:text-[#52aae0]",
    match: (p: string) => p.startsWith("/vote"),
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
  ],
};

export function PageNavigation() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const { address, isConnected } = useAccount();
  const { data: adminData } = useAdminStatus(address as Address, isConnected);

  const tabs = adminData?.isAdmin ? [...TABS, ADMIN_TAB] : TABS;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/stories?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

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

      {/* Integrated Search Bar */}
      <form
        onSubmit={handleSearch}
        className="top-search"
      >
        <div className="relative flex items-center">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search stories"
            aria-label="Search stories"
          />
          <button
            type="submit"
            className="absolute right-0 h-9 w-9 flex items-center justify-center"
            aria-label="Search"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </nav>
  );
}
