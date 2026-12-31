"use client";

import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { streamFrom } from "@/lib/live";

/** A video or stream that plays here. Nothing loads from the other site until somebody presses play. */
export function Player({ url, title, start = false }: { url: string; title: string; start?: boolean }) {
  const [on, setOn] = useState(start);
  const stream = streamFrom(url, typeof location === "undefined" ? undefined : location.hostname);
  if (!stream) return null;
  if (!stream.embed)
    return (
      <a href={stream.url} target="_blank" rel="noopener noreferrer" className="player player-out">
        <ExternalLink aria-hidden="true" /> Open it on {stream.site}
      </a>
    );
  if (!on)
    return (
      <button type="button" className="player" onClick={() => setOn(true)}>
        <Play aria-hidden="true" />
        <span>
          <b>{stream.site === "X" ? "Show the post" : "Play the video"}</b> from {stream.site}
        </span>
      </button>
    );
  return (
    <iframe
      className="player"
      data-site={stream.site}
      src={stream.embed}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
    />
  );
}
