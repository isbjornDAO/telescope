"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, Menu, User } from "lucide-react";
import { useAccount } from "wagmi";
import type { Address } from "viem";

import { ConnectButton } from "@/components/connect-button";
import { TopClock } from "@/components/sky-clock";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { OnAir, PageNavigation, tabsFor } from "@/components/page-navigation";
import { SearchEverything } from "@/components/search/search-everything";
import { useAdminStatus } from "@/hooks/use-admin-status";

/** One bar on every page, over the sky: name, tabs, search, time, sign-in. */
export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname() ?? "/";
  const { address, isConnected } = useAccount();
  const { data: adminData } = useAdminStatus(address as Address, isConnected);
  const tabs = tabsFor(adminData?.isAdmin);

  return (
    <header className="top-bar">
      <Link href="/" className="wordmark" aria-label="Telescope, home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logos/telescope-logo-dark.svg" alt="" width={156} height={30} />
      </Link>
      <PageNavigation />
      <div className="top-bar-tools">
        <SearchEverything />
        <TopClock />
        <ConnectButton />
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetTrigger asChild>
            <button className="top-bar-menu" aria-label="Menu">
              <Menu className="h-5 w-5" />
            </button>
          </SheetTrigger>
          <SheetContent side="right" className="menu-sheet">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <nav>
              {tabs.map(({ href, label, icon: Icon, match, submenu }) => (
                <div key={href} className="menu-group">
                  <Link href={href} onClick={() => setIsOpen(false)} aria-current={match(pathname) ? "page" : undefined}>
                    <Icon className="mr-3 inline h-6 w-6" aria-hidden="true" />
                    {label}
                    {href === "/calendar" && <OnAir />}
                  </Link>
                  {submenu && (
                    <ul>
                      {submenu.slice(label === "Build" ? 0 : 1).map((item) => (
                        <li key={item.href}>
                          {item.locked ? (
                            <span className="menu-locked"><Lock aria-hidden="true" /> {item.label}<span className="sr-only">, not open yet</span></span>
                          ) : (
                            <Link href={item.href} onClick={() => setIsOpen(false)}>
                              {item.label}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              {isConnected && (
                <div className="menu-group">
                  <Link href={`/profile/${address}`} onClick={() => setIsOpen(false)}>
                    <User className="mr-2 inline h-5 w-5" /> Profile
                  </Link>
                </div>
              )}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
