"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Earth } from "@/components/earth/earth";
import { StorySighting } from "@/components/earth/story-sighting";
import { ParallaxBanner } from "@/components/parallax-banner";
import { STORIES, type Story } from "@/lib/stories";

/** The bear, the telescope, and what it is looking at. */
export function HomeHero() {
  const [picked, setPicked] = useState<Story | null>(null);

  useEffect(() => {
    if (!picked) return;
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setPicked(null);
    addEventListener("keydown", escape);
    return () => removeEventListener("keydown", escape);
  }, [picked]);

  return (
    <section className="hero" data-zoomed={picked ? "" : undefined} aria-label="Stories on the Earth">
      <ParallaxBanner>
        <Earth stories={STORIES} picked={picked} onPick={setPicked} className="hero-earth" />
      </ParallaxBanner>
      <div className="hero-words">
        {picked ? (
          <StorySighting story={picked} stories={STORIES} onPick={setPicked} />
        ) : (
          <>
            <h1>Discover Climate Solutions</h1>
            <p>Open global community supporting climate scientists &amp; people in the field.</p>
            <div className="sighting-actions">
              <Button type="button"  onClick={() => setPicked(STORIES[Math.floor(Math.random() * STORIES.length)])}>
                Explore
              </Button>
              <Link href="/calendar" className={buttonVariants({ variant: "sky" })}>
                <CalendarDays className="mr-2 h-5 w-5" aria-hidden="true" /> Live events
              </Link>
            </div>
          </>
        )}
      </div>
      <Image src="/logo.png" alt="A polar bear looking through a telescope" width={384} height={346} priority className="hero-bear" />
      <svg className="snow-edge" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 58C150 20 330 22 520 52s330 44 520 18 300-34 400-14v64H0Z" />
      </svg>
    </section>
  );
}
