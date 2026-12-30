"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { ParallaxBanner } from "@/components/parallax-banner";

/**
 * Every page sits under the same night sky. The homepage draws its own, full
 * height, with the Earth in it. The others get a strip of it above the page.
 */
export function SiteFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  if (pathname === "/")
    return (
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    );

  return (
    <div className="flex min-h-screen flex-col">
      <div className="sky-strip">
        <ParallaxBanner />
        <Navbar />
        <div className="sky-strip-bear">
          <Link href="/" aria-label="Telescope home">
            <Image src="/logo.png" alt="" width={384} height={346} priority />
          </Link>
        </div>
      </div>
      {pathname.startsWith("/community") || pathname.startsWith("/forum") ? (
        <main className="community-page">{children}</main>
      ) : (
        <main className="relative z-20 -mt-5 flex-1 pb-12 sm:-mt-7">
          <div className="mx-auto w-full max-w-[1120px] px-2.5 sm:px-5">
            <div className="retro-shell min-h-[650px] p-3 sm:p-6">{children}</div>
          </div>
        </main>
      )}
      <Footer />
    </div>
  );
}
