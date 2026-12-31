"use client";

import { useState } from "react";
import Image from "next/image";
import { ExternalLink, Play } from "lucide-react";
import { SocialIcon } from "@/components/social-links";
import { streamFrom } from "@/lib/live";

/** They already pressed play once, so the film starts by itself. */
const withPlay = (embed: string) => {
  const url = new URL(embed);
  url.searchParams.set("autoplay", url.hostname.endsWith("twitch.tv") ? "true" : "1");
  return url.href;
};

/** YouTube's still pictures, the sharp one first. Older videos have no sharp one. */
const STILLS = ["maxresdefault", "hqdefault"];

/** A video or stream that plays here. Nothing loads from the other site until somebody presses play, here or (`start`) on the thing that opened it. */
export function Player({ url, title, start = false }: { url: string; title: string; start?: boolean }) {
  const [on, setOn] = useState(start);
  const [still, setStill] = useState(0);
  const stream = streamFrom(url, typeof location === "undefined" ? undefined : location.hostname);
  if (!stream) return null;
  if (!stream.embed)
    return (
      <a href={stream.url} target="_blank" rel="noopener noreferrer" className="player player-out">
        <ExternalLink aria-hidden="true" /> Open it on {stream.site}
      </a>
    );
  const film = stream.site !== "X";
  const picture = /youtube-nocookie\.com\/embed\/([\w-]+)$/.exec(stream.embed)?.[1];
  if (!on && film)
    return (
      <button type="button" className="player" data-film="" aria-label={`Play the video from ${stream.site}`} onClick={() => setOn(true)}>
        {picture && STILLS[still] && <Image src={`https://i.ytimg.com/vi/${picture}/${STILLS[still]}.jpg`} alt="" fill sizes="(max-width: 767px) 100vw, 640px" onError={() => setStill(still + 1)} />}
        <Play aria-hidden="true" />
        <span>
          {stream.site === "YouTube" && <SocialIcon place="youtube" />} {stream.site}
        </span>
      </button>
    );
  if (!on)
    return (
      <button type="button" className="player" onClick={() => setOn(true)}>
        <Play aria-hidden="true" />
        <span>
          <b>Show the post</b> from X
        </span>
      </button>
    );
  return (
    <iframe
      className="player"
      data-site={stream.site}
      src={film ? withPlay(stream.embed) : stream.embed}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
    />
  );
}
