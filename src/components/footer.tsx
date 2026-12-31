import Link from "next/link";
import { SocialIcon } from "@/components/social-links";
import { PLACES, type SocialPlace } from "@/lib/socials";

/** X and Instagram, nothing else. Instagram joins once we have its address. */
const LINKS: [SocialPlace, string][] = [["x", "https://x.com/IsbjornDAO"]];

export function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <Link href="/" className="wordmark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/telescope-logo-dark.svg" alt="Telescope" width={156} height={30} />
        </Link>
        <p className="made-by">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/isbjorn-mark-dark.svg" alt="" width={44} height={44} loading="lazy" />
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
