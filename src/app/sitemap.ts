import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";
import { STORIES } from "@/lib/stories";

const PAGES = ["", "/stories", "/community", "/projects", "/tournaments", "/tv", "/calendar", "/shop"];

/** The pages a search engine should know: the tabs and every story. Teams stay out until they agree. */
export default function sitemap(): MetadataRoute.Sitemap {
  const at = (path: string) => `${siteConfig.url.base}${path}`;
  return [...PAGES.map((path) => ({ url: at(path) })), ...STORIES.map((s) => ({ url: at(`/stories/${s.id}`) }))];
}
