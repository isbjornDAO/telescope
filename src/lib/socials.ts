import { z } from "zod";

/** The places people can link, in the order they show. A link only counts when it goes to that place. */
export const PLACES = {
  x: { name: "X", hosts: ["x.com", "twitter.com"], at: (h: string) => `https://x.com/${h}` },
  instagram: { name: "Instagram", hosts: ["instagram.com"], at: (h: string) => `https://www.instagram.com/${h}` },
  linkedin: { name: "LinkedIn", hosts: ["linkedin.com"], at: (h: string) => `https://www.linkedin.com/in/${h}` },
  youtube: { name: "YouTube", hosts: ["youtube.com"], at: (h: string) => `https://www.youtube.com/@${h}` },
  bluesky: { name: "Bluesky", hosts: ["bsky.app"], at: (h: string) => `https://bsky.app/profile/${h}` },
  github: { name: "GitHub", hosts: ["github.com"], at: (h: string) => `https://github.com/${h}` },
  website: { name: "Website", hosts: null, at: null },
} as const;
export type SocialPlace = keyof typeof PLACES;
export const SOCIAL_PLACES = Object.keys(PLACES) as SocialPlace[];

/** "@iggy", "iggy" or a whole link. Null when it does not lead to that place. */
export function socialLink(place: SocialPlace, typed: string): string | null {
  const text = typed.trim();
  const { hosts, at } = PLACES[place];
  if (at && /^@?[\w.-]{1,60}$/.test(text) && !hosts?.some((h) => text.endsWith(h))) return at(text.replace(/^@/, ""));
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    const host = url.hostname.toLowerCase();
    if (!host.includes(".") || url.username || url.password) return null;
    if (hosts && !hosts.some((h) => host === h || host.endsWith(`.${h}`))) return null;
    return `https://${url.host}${url.pathname}${url.search}`.replace(/\/$/, "");
  } catch {
    return null;
  }
}

const link = (place: SocialPlace) =>
  z
    .string()
    .max(200)
    .transform((typed, ctx) => {
      const url = typed.trim() ? socialLink(place, typed) : undefined;
      if (url === null) ctx.addIssue({ code: "custom", message: `That is not a ${PLACES[place].name} link.` });
      return url ?? undefined;
    })
    .optional();

export const Socials = z.object({ x: link("x"), instagram: link("instagram"), linkedin: link("linkedin"), youtube: link("youtube"), bluesky: link("bluesky"), github: link("github"), website: link("website") });
export type Socials = z.infer<typeof Socials>;
