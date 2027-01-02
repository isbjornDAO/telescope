"use client";

import { useCallback, useState, type CSSProperties } from "react";
import Image from "next/image";
import { usePublicTeams } from "@/hooks/use-partners";
import { logoOwnerOf } from "@/lib/organisations";
import type { Story } from "@/lib/stories";
import { TOPIC_COLOR } from "@/lib/topic-color";
import { initialsOf } from "@/lib/world/builder-board";

interface Props { title: string; tone: string; /** Whose picture on GitHub is the logo. */ owner?: string; /** Its own logo file. */ logo?: string; emoji?: string | null; src?: string }

/** A project's face: its logo on plain white, or the emoji somebody picked for it, or two letters of its name on its topic's colour. */
export function Mark({ title, tone, owner, logo, emoji, src = logo ?? (owner && `https://github.com/${owner}.png?size=200`) }: Props) {
  const [failed, setFailed] = useState(false);
  // A picture can fail before the page is awake to hear about it.
  const gone = useCallback((img: HTMLImageElement | null) => void (img?.complete && !img.naturalWidth && setFailed(true)), []);
  return (
    <span className="mark-face" style={{ "--tone": tone } as CSSProperties} aria-hidden="true">
      {src && !failed ? (
        <Image src={src} alt="" width={200} height={200} ref={gone} onError={() => setFailed(true)} />
      ) : emoji ? (
        <i data-emoji="">{emoji}</i>
      ) : (
        // Drawn, so the letters fit the box at any size.
        <svg viewBox="0 0 40 40"><text x="20" y="26.5" textAnchor="middle">{initialsOf(title)}</text></svg>
      )}
    </span>
  );
}

/** The team behind a story. Its logo waits until it has agreed to be public here. */
export function TeamMark({ team }: { team: Story }) {
  const shown = usePublicTeams().includes(team.id);
  return <Mark title={team.by} tone={TOPIC_COLOR[team.cat]} owner={shown ? logoOwnerOf(team.id) : undefined} src={team.by === "Isbjorn" ? "/logo.png" : undefined} />;
}
