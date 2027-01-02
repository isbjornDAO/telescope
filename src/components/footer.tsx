import { SocialIcon } from "@/components/social-links";
import { PLACES, type SocialPlace } from "@/lib/socials";

/** One small row: who made it, then X and Instagram, nothing else. Instagram joins once we have its address. */
const LINKS: [SocialPlace, string][] = [["x", "https://x.com/IsbjornDAO"]];

export function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <p className="made-by">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/isbjorn-mark-dark.svg" alt="" width={24} height={24} loading="lazy" />
          Made by Isbjorn, for the bears.
        </p>
        <nav aria-label="Elsewhere">
          {LINKS.map(([place, href]) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer" aria-label={PLACES[place].name}>
              <SocialIcon place={place} />
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
