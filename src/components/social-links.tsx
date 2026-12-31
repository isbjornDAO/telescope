import { Github, Globe, Instagram, type LucideIcon } from "lucide-react";
import { PLACES, SOCIAL_PLACES, type SocialPlace, type Socials } from "@/lib/socials";

const ICONS: Partial<Record<SocialPlace, LucideIcon>> = { instagram: Instagram, github: Github, website: Globe };
/** The marks lucide does not draw, or only draws in outline. */
const DRAWN: Partial<Record<SocialPlace, string>> = {
  x: "M17.6 3h3.3l-7.2 8.2L22.2 21h-6.6l-5.2-6.8L4.5 21H1.2l7.7-8.8L.8 3h6.8l4.7 6.2L17.6 3Zm-1.2 16h1.8L6.7 4.9H4.7L16.4 19Z",
  linkedin: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  youtube: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.930.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.930 24 12 24 12s0-3.930-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
  bluesky: "M6.3 4.4C8.6 6.1 11 9.6 12 11.5c1-1.9 3.4-5.4 5.7-7.1 1.7-1.2 4.3-2.2 4.3.9 0 .6-.4 5.2-.6 5.9-.7 2.6-3.3 3.3-5.6 2.9 4 .7 5 3 2.8 5.2-4.2 4.3-6-1.1-6.5-2.5-.1-.2-.1-.4-.1-.3 0-.1 0 .1-.1.3-.5 1.4-2.3 6.8-6.5 2.5-2.2-2.2-1.2-4.5 2.8-5.2-2.3.4-4.9-.3-5.6-2.9C2.4 10.500 2 5.900 2 5.300c0-3.100 2.600-2.100 4.300-.9Z",
};

export function SocialIcon({ place }: { place: SocialPlace }) {
  const Icon = ICONS[place];
  return Icon ? (
    <Icon aria-hidden="true" />
  ) : (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={DRAWN[place]} />
    </svg>
  );
}

/** Where else to find somebody, each by its own mark. They open in a new tab. */
export function SocialLinks({ of: links, name }: { of?: Socials; name: string }) {
  const places = SOCIAL_PLACES.filter((p) => links?.[p]);
  if (!places.length) return null;
  return (
    <ul className="socials" aria-label={`${name} elsewhere`}>
      {places.map((p) => (
        <li key={p}>
          <a href={links![p]} target="_blank" rel="noopener noreferrer nofollow" title={PLACES[p].name} aria-label={PLACES[p].name} data-place={p}>
            <SocialIcon place={p} />
          </a>
        </li>
      ))}
    </ul>
  );
}
