import type { Metadata } from "next";
import localFont from "next/font/local";
import { FIRST_LOOK, TIME_KEY } from "@/lib/sky-time";

import "./globals.css";
import "./look.css";

import { siteConfig } from "@/lib/site";
import { ThemeProvider } from "next-themes";
import { Web3Provider } from "@/components/providers/web3";
import { Toaster } from "@/components/ui/toaster";
import { SiteSounds } from "@/components/explore/sound";
import { SkyClock } from "@/components/sky-clock";
import { OfflineReady } from "@/components/offline-ready";
import { SiteFrame } from "@/components/site-frame";
import { ViewTransitions } from "next-view-transitions";
import { Analytics } from "@vercel/analytics/react"

// Only for headlines you read: story titles, story numbers and the homepage title.
const fraunces = localFont({
  src: "./fonts/fraunces.woff2",
  variable: "--font-fraunces",
  weight: "100 900",
});
const archivo = localFont({
  src: "./fonts/archivo.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url.base),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  authors: [
    {
      name: siteConfig.author,
      url: siteConfig.url.author,
    },
  ],
  creator: siteConfig.author,
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 5,
    userScalable: true,
  },
  appleWebApp: {
    title: siteConfig.name,
    capable: true,
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteConfig.url.base,
    title: siteConfig.name,
    description: siteConfig.description,
    siteName: siteConfig.name,
    images: "/opengraph-image",
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
    images: "/opengraph-image",
    creator: "@gabrielrvita",
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/icons/192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ViewTransitions>
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${archivo.variable} ${fraunces.variable} antialiased`}
      >
        <script dangerouslySetInnerHTML={{ __html: FIRST_LOOK }} />
        <ThemeProvider attribute="class" storageKey={TIME_KEY} defaultTheme="light" enableSystem={false}>
          <SkyClock />
          <Web3Provider>
            <SiteFrame>{children}</SiteFrame>
            <Toaster />
          </Web3Provider>
        </ThemeProvider>
        <SiteSounds />
        <OfflineReady />
        <Analytics />
      </body>
    </html>
    </ViewTransitions>
  );
}
