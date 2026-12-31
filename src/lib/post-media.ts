import { streamFrom } from "@/lib/live";

/** `opens` when the card can show the post itself, in that site's own frame. A profile or a company page cannot. */
export interface Media { url: string; site: "x" | "linkedin" | null; who?: string; what?: string; opens?: true }

/** A video that plays here, or a post on X or LinkedIn that gets a small card. */
export function mediaFrom(link: string): Media | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^(www|m|mobile)\./, "");
  const [one = "", two = ""] = url.pathname.split("/").filter(Boolean);
  const frame = !!streamFrom(link)?.embed;
  const opens = frame ? ({ opens: true } as const) : {};
  if (host === "x.com" || host === "twitter.com") return { url: link, site: "x", who: one && one !== "i" ? `@${one}` : undefined, what: two === "status" ? "Post on X" : "On X", ...opens };
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) {
    const post = one === "posts" || one === "feed" || one === "pulse";
    return { url: link, site: "linkedin", who: one === "posts" ? (two.includes("_") ? two.split("_")[0] : undefined) : ["company", "in"].includes(one) ? two : undefined, what: post ? "Post on LinkedIn" : "On LinkedIn", ...opens };
  }
  return frame ? { url: link, site: null } : null;
}

/** The first link in somebody's words that has something to show, and the words without it when it stands at their end. */
export function mediaIn(words: string): { media: Media | null; text: string } {
  for (const found of words.match(/https:\/\/[^\s<>()\[\]"']+/g) ?? []) {
    const link = found.replace(/[.,;:!?]+$/, "");
    const media = mediaFrom(link);
    if (!media) continue;
    const text = words.trim();
    return { media, text: text.endsWith(link) && !text.endsWith(`](${link}`) ? text.slice(0, -link.length).trim() : words };
  }
  return { media: null, text: words };
}
