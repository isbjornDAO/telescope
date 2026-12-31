"use client";

import { useState } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import { ExternalLink, Play } from "lucide-react";
import { SocialIcon } from "@/components/social-links";
import { streamFrom, type Stream } from "@/lib/live";

/** They already pressed play once, so the film starts by itself. */
const withPlay = (embed: string) => {
  const url = new URL(embed);
  url.searchParams.set("autoplay", url.hostname.endsWith("twitch.tv") ? "true" : "1");
  return url.href;
};

/** YouTube's still pictures, the sharp one first. Older videos have no sharp one. */
const STILLS = ["maxresdefault", "hqdefault"];

const here = () => (typeof location === "undefined" ? undefined : location.hostname);

/** At night X draws its post dark, like the page round it. LinkedIn has one look only. */
const atNight = (embed: string) => {
  const url = new URL(embed);
  url.searchParams.set("theme", "dark");
  return url.href;
};

/** The other site's own frame. It may run its scripts and open its links in a new tab, and can touch nothing on this page. */
function Frame({ stream, title, play }: { stream: Stream; title: string; play?: boolean }) {
  const night = useTheme().resolvedTheme === "dark";
  if (!stream.embed) return null;
  return (
    <iframe
      className="player"
      data-site={stream.site}
      data-post={stream.post ? "" : undefined}
      src={play ? withPlay(stream.embed) : stream.post && stream.site === "X" && night ? atNight(stream.embed) : stream.embed}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
    />
  );
}

/** A post from X or LinkedIn in that site's own frame. Whoever shows this has already been asked for it. */
export function PostFrame({ url, title }: { url: string; title: string }) {
  const stream = streamFrom(url, here());
  return stream?.post ? <Frame stream={stream} title={title} /> : null;
}

/** A video or stream that plays here. Nothing loads from the other site until somebody presses play, here or (`start`) on the thing that opened it. */
export function Player({ url, title, start = false }: { url: string; title: string; start?: boolean }) {
  const [on, setOn] = useState(start);
  const [still, setStill] = useState(0);
  const stream = streamFrom(url, here());
  if (!stream) return null;
  if (!stream.embed)
    return (
      <a href={stream.url} target="_blank" rel="noopener noreferrer" className="player player-out">
        <ExternalLink aria-hidden="true" /> Open it on {stream.site}
      </a>
    );
  const film = !stream.post;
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
          <b>Show the post</b> from {stream.site}
        </span>
      </button>
    );
  return <Frame stream={stream} title={title} play={film} />;
}
