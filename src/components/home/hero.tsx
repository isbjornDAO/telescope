"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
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
    <section className="hero" aria-label="Stories on the Earth">
      <ParallaxBanner>
        <Earth stories={STORIES} picked={picked} onPick={setPicked} className="hero-earth" />
      </ParallaxBanner>
      <div className="hero-words">
        {picked ? (
          <StorySighting story={picked} stories={STORIES} onPick={setPicked} />
        ) : (
          <>
            <h1>Climate solutions, up close</h1>
            <p>{STORIES.length} climate stories. Turn the Earth and pick a light.</p>
            <div className="sighting-actions">
              <button type="button" className="sun-button" onClick={() => setPicked(STORIES[Math.floor(Math.random() * STORIES.length)])}>
                Take me somewhere
              </button>
              <Link href="/forum" className="sky-button">
                Join the forum
              </Link>
            </div>
          </>
        )}
      </div>
      <Image src="/logo.png" alt="A polar bear looking through a telescope" width={384} height={346} priority className="hero-bear" />
      <svg className="hero-snow" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 58C150 20 330 22 520 52s330 44 520 18 300-34 400-14v64H0Z" />
      </svg>
    </section>
  );
}
