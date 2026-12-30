import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

/** What a phone shows when Telescope is added to the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: siteConfig.name,
    description: siteConfig.description,
    start_url: "/",
    display: "standalone",
    background_color: "#13224a",
    theme_color: "#13224a",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/512-round.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
