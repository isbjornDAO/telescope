"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { ParallaxBanner } from "@/components/parallax-banner";

/** Pages whose title stands in the sky, beside the bear. The sky is taller there and the page has no sheet behind it. */
const TITLED = new Set(["/stories", "/calendar", "/shop", "/projects", "/research", "/tournaments"]);

const Skip = () => <a href="#page" className="skip">Skip to the page</a>;

/**
 * Every page sits under the same night sky. The homepage draws its own, full
 * height, with the Earth in it. The others get a strip of it above the page.
 */
export function SiteFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  if (pathname === "/")
    return (
      <div className="flex min-h-screen flex-col">
        <Skip />
        <Navbar />
        <main id="page" className="flex-1">{children}</main>
        <Footer />
      </div>
    );

  const titled = TITLED.has(pathname);
  // One story, team or person opens with a picture. The bear stands on its edge.
  const pictured = /^\/(stories|organisations|profile)\/./.test(pathname);
  return (
    <div className="flex min-h-screen flex-col">
      <Skip />
      <div className={titled ? "sky-strip sky-tall" : pictured ? "sky-strip sky-edge" : "sky-strip"}>
        <ParallaxBanner lowLand={titled} />
        <Navbar />
        <div className="sky-strip-bear">
          {/* The logo in the bar is the same link, so keyboards and screen readers skip this one. */}
          <Link href="/" tabIndex={-1} aria-hidden="true">
            <Image src="/logo.png" alt="" width={384} height={346} priority />
          </Link>
        </div>
      </div>
      {titled ? (
        <main id="page" className="titled-page">{children}</main>
      ) : pathname.startsWith("/community") || pathname.startsWith("/forum") ? (
        <main id="page" className="community-page">{children}</main>
      ) : (
        <main id="page" className={pictured ? "plain-page pictured-page" : "plain-page"}>{children}</main>
      )}
      <Footer />
    </div>
  );
}
