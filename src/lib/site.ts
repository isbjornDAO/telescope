import { env } from "@/env";
import { SiteConfig } from "@/types";

export const siteConfig: SiteConfig = {
  name: "Telescope",
  author: "Isbjorn",
  description:
    "Climate solutions that work, the people building them, and a place to talk about what comes next. By Isbjorn.",
  keywords: [
    "isbjorn",
    "climate",
    "climate solutions",
    "research",
    "builders",
    "conservation",
    "polar bears",
    "telescope",
  ],
  url: {
    base: env.NEXT_PUBLIC_APP_URL || "https://isbjorn.xyz",
    author: "https://gabrielrusso.me",
  },
  links: {
    twitter: "https://x.com/IsbjornDAO",
    discord: "https://discord.gg/tyFug3Pz8G",
    telegram: "https://t.me/iggyavax",
    github: "https://github.com/isbjornDAO/telescope",
  },
  ogImage: `${env.NEXT_PUBLIC_APP_URL}/og.jpg`,
};
