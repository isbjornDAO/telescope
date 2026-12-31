"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Footer } from "@/components/footer";
import { StraightToCommunity } from "@/components/home/straight-to-community";
import { Navbar } from "@/components/navbar";
import { ParallaxBanner } from "@/components/parallax-banner";

const Skip = () => <a href="#page" className="skip">Skip to the page</a>;

/**
 * Every page sits under the same sky. The homepage draws its own, full height, with the Earth in it.
 * The others get a strip of it above the page, with the bear sitting in the snow at its foot.
 */
export function SiteFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const [cameInAt] = useState(pathname);
  if (pathname === "/")
    return (
      <div className="flex min-h-screen flex-col">
        <Skip />
        <StraightToCommunity cameInAt={cameInAt} />
        <Navbar />
        <main id="page" className="flex-1">{children}</main>
        <Footer />
      </div>
    );

  // Stories has its name in the sky, beside the bear. The sky is taller there.
  const titled = pathname === "/stories";
  // One story, team or person opens with a picture. The bear sits on its edge.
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
        {/* A drift that rises on the right, where the bear sits. */}
        <svg className="snow-edge" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 40C170 26 330 28 520 40s360 14 560-6 260-26 360-16v43H0Z" />
        </svg>
      </div>
      <main id="page" className={titled ? "titled-page" : pictured ? "plain-page pictured-page" : "plain-page"}>{children}</main>
      <Footer />
    </div>
  );
}
