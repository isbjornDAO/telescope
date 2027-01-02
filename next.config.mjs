/** @type {import('next').NextConfig} */
const nextConfig = {
  // So the browser knows whether this is the live site: see src/lib/live-site.ts.
  // And whether pictures can be added (src/lib/storage/media.ts): only a yes or a no leaves here, never a key.
  env: {
    NEXT_PUBLIC_VERCEL_ENV: process.env.VERCEL_ENV ?? "",
    NEXT_PUBLIC_PICTURES: process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY ? "yes" : "no",
  },
  webpack(config) {
    // Optional extras of the sign-in library that this site does not use.
    config.resolve.alias["@farcaster/mini-app-solana"] = false;
    return config;
  },
  experimental: {
    serverComponentsExternalPackages: ["@aws-sdk/client-s3", "@aws-sdk/s3-request-presigner"],
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Nobody else may show these pages inside a page of their own: a hidden frame is how a click gets stolen.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/forum', destination: '/community', permanent: false },
      { source: '/vote', destination: '/community/vote', permanent: false },
      {
        source: '/claim',
        destination: '/shop',
        permanent: true,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'substack-post-media.s3.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: '*.substack.com',
      },
      {
        protocol: 'https',
        hostname: 'substackcdn.com',
      },
      {
        protocol: 'https',
        hostname: 'cdn.substack.com',
      },
      {
        protocol: 'https',
        hostname: '*.medium.com',
      },
      {
        protocol: 'https',
        hostname: 'miro.medium.com',
      },
      {
        protocol: 'https',
        hostname: '*.wordpress.com',
      },
      {
        protocol: 'https',
        hostname: 'i0.wp.com',
      },
      {
        protocol: 'https',
        hostname: 'i1.wp.com',
      },
      {
        protocol: 'https',
        hostname: 'i2.wp.com',
      },
      {
        protocol: 'https',
        hostname: 'secure.gravatar.com',
      },
      {
        protocol: 'https',
        hostname: 'rcdn.salvor.io',
      },
      {
        protocol: 'https',
        hostname: 'cdn.discordapp.com',
      },
      // The still picture of a YouTube video, fetched by us so YouTube sees nobody until they press play.
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        pathname: '/vi/**',
      },
      // Photos of places for events, each with its credit: src/lib/event-photos.json.
      {
        protocol: 'https',
        hostname: 'thumb.wikimedia.org',
        pathname: '/wikipedia/commons/**',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
        pathname: '/wikipedia/commons/**',
      },
      // Logos of the open projects on /projects.
      {
        protocol: 'https',
        hostname: 'github.com',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
    ],
  },
};

export default nextConfig;
