import { Player } from "@/components/player";
import { SocialIcon } from "@/components/social-links";
import type { Media } from "@/lib/post-media";

/** A video that plays here, or a small card with the mark of the place it is on. */
export function MediaCard({ media: { url, site, who, what } }: { media: Media }) {
  if (!site) return <Player url={url} title="Video in this post" />;
  return (
    <a href={url} target="_blank" rel="nofollow ugc noopener noreferrer" className="link-card" data-site={site}>
      <SocialIcon place={site} />
      <span>
        <b>{who ?? what}</b>
        {who && <small>{what}</small>}
      </span>
    </a>
  );
}
