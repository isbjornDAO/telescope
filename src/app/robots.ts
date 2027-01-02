import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

/** Search engines may read every page people can. Not the admin pages, not the API. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: `${siteConfig.url.base}/sitemap.xml`,
  };
}
