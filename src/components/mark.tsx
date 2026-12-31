"use client";

import { useCallback, useState, type CSSProperties } from "react";
import Image from "next/image";
import { teamOf } from "@/lib/organisations";
import type { Story } from "@/lib/stories";
import { TOPIC_COLOR } from "@/lib/topic-color";

interface Props { title: string; tone: string; /** Whose picture on GitHub is the logo. */ owner?: string; emoji?: string | null; src?: string }

/** A project's face: its logo, or the emoji somebody picked for it, or its first letter. */
export function Mark({ title, tone, owner, emoji, src = owner && `https://github.com/${owner}.png?size=200` }: Props) {
  const [failed, setFailed] = useState(false);
  // A picture can fail before the page is awake to hear about it.
  const gone = useCallback((img: HTMLImageElement | null) => void (img?.complete && !img.naturalWidth && setFailed(true)), []);
  return (
    <span className="mark-face" style={{ "--tone": tone } as CSSProperties} aria-hidden="true">
      {src && !failed ? <Image src={src} alt="" width={200} height={200} ref={gone} onError={() => setFailed(true)} /> : <i data-emoji={emoji ? "" : undefined}>{emoji || title.slice(0, 1)}</i>}
    </span>
  );
}

/** The team behind a story. */
export function TeamMark({ team }: { team: Story }) {
  const [, owner] = teamOf(team.id).socials?.github?.match(/^https:\/\/github\.com\/([^/]+)$/) ?? [];
  return <Mark title={team.by} tone={TOPIC_COLOR[team.cat]} owner={owner} src={team.by === "Isbjorn" ? "/logo.png" : undefined} />;
}
