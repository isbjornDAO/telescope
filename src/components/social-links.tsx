import { Github, Globe, Instagram, Linkedin, Youtube, type LucideIcon } from "lucide-react";
import { PLACES, SOCIAL_PLACES, type SocialPlace, type Socials } from "@/lib/socials";

const ICONS: Partial<Record<SocialPlace, LucideIcon>> = { instagram: Instagram, linkedin: Linkedin, youtube: Youtube, github: Github, website: Globe };
/** The two marks lucide does not draw. */
const DRAWN: Partial<Record<SocialPlace, string>> = {
  x: "M17.6 3h3.3l-7.2 8.2L22.2 21h-6.6l-5.2-6.8L4.5 21H1.2l7.7-8.8L.8 3h6.8l4.7 6.2L17.6 3Zm-1.2 16h1.8L6.7 4.9H4.7L16.4 19Z",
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

/** Where else to find somebody. Each one opens in a new tab. */
export function SocialLinks({ of: links, name }: { of?: Socials; name: string }) {
  const places = SOCIAL_PLACES.filter((p) => links?.[p]);
  if (!places.length) return null;
  return (
    <ul className="socials" aria-label={`${name} elsewhere`}>
      {places.map((p) => (
        <li key={p}>
          <a href={links![p]} target="_blank" rel="noopener noreferrer nofollow">
            <SocialIcon place={p} /> {PLACES[p].name}
          </a>
        </li>
      ))}
    </ul>
  );
}
