"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Player, PostFrame } from "@/components/player";
import { SocialIcon } from "@/components/social-links";
import type { Media } from "@/lib/post-media";

const NAMES = { x: "X", linkedin: "LinkedIn" } as const;

/**
 * A video that plays here, or a small card with the mark of the place it is on. A post opens under its card, in that
 * site's own frame, once somebody asks for it: until then their browser asks X or LinkedIn for nothing. The arrow
 * goes to the post where it was written, in case the frame stays empty.
 */
export function MediaCard({ media: { url, site, who, what, opens } }: { media: Media }) {
  const [open, setOpen] = useState(false);
  if (!site) return <Player url={url} title="Video in this post" />;
  const out = { href: url, target: "_blank", rel: "nofollow ugc noopener noreferrer" };
  if (!opens)
    return (
      <a {...out} className="link-card" data-site={site}>
        <SocialIcon place={site} />
        <span>
          <b>{who ?? what}</b>
          {who && <small>{what}</small>}
        </span>
      </a>
    );
  return (
    <div className="link-opens">
      <button type="button" className="link-card" data-site={site} aria-expanded={open} onClick={() => setOpen(!open)}>
        <SocialIcon place={site} />
        <span>
          <b>{who ?? what}</b>
          <small>{open ? "Hide the post" : "Show the post"}</small>
        </span>
      </button>
      <a {...out} className="link-out" title={`Open it on ${NAMES[site]}`} aria-label={`Open it on ${NAMES[site]}`}>
        <ArrowUpRight aria-hidden="true" />
      </a>
      {open && <PostFrame url={url} title={who ? `${what}, ${who}` : what ?? "Post"} />}
    </div>
  );
}
