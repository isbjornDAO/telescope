import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Environment for Telescope.
 *
 * Nothing here is required to BUILD the site. A missing key disables the
 * feature that needs it and says so at runtime; it never fails the deploy.
 * Discord, in particular, is a legacy surface — the world does not need it.
 *
 * Secrets that protect data are checked at runtime instead, in
 * `src/lib/world/crypto.ts`, which refuses to run in production on a
 * fallback key rather than silently weakening encryption.
 */
export const env = createEnv({
  // An empty value in a dashboard counts as "not set", not as a valid empty string.
  emptyStringAsUndefined: true,
  server: {
    DATABASE_URL: z.string().min(1).optional(),
    DISCORD_CLIENT_ID: z.string().min(1).optional(),
    DISCORD_CLIENT_SECRET: z.string().min(1).optional(),
    DISCORD_BOT_TOKEN: z.string().min(1).optional(),
    NEXTAUTH_SECRET: z.string().min(1).optional(),
    R2_ACCOUNT_ID: z.string().min(1).optional(),
    R2_ACCESS_KEY_ID: z.string().min(1).optional(),
    R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    R2_BUCKET_NAME: z.string().min(1).optional(),
    R2_PUBLIC_URL: z.string().url().optional(),
    // Puppets can be bought and sold only while this is exactly "true".
    MARKET_OPEN: z.string().optional(),
    AVALANCHE_RPC_URL: z.string().url().optional(),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.string().url().optional(),
    NEXT_PUBLIC_ENVIRONMENT: z.string().min(3).optional(),
    NEXT_PUBLIC_PRIVY_APP_ID: z.string().min(1).optional(),
    NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID: z.string().min(1).optional(),
  },
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    DISCORD_CLIENT_ID: process.env.DISCORD_CLIENT_ID,
    DISCORD_CLIENT_SECRET: process.env.DISCORD_CLIENT_SECRET,
    DISCORD_BOT_TOKEN: process.env.DISCORD_BOT_TOKEN,
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
    R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME: process.env.R2_BUCKET_NAME,
    R2_PUBLIC_URL: process.env.R2_PUBLIC_URL,
    MARKET_OPEN: process.env.MARKET_OPEN,
    AVALANCHE_RPC_URL: process.env.AVALANCHE_RPC_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_ENVIRONMENT: process.env.NEXT_PUBLIC_ENVIRONMENT,
    NEXT_PUBLIC_PRIVY_APP_ID: process.env.NEXT_PUBLIC_PRIVY_APP_ID,
    NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID:
      process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID,
  },
});

/**
 * Which features are switched off because their key is absent.
 *
 * This is a function, not an object, and it is SERVER ONLY. Reading a
 * server-side variable while a module is being evaluated in the browser
 * throws, and because `@/env` reaches the client bundle through siteConfig,
 * an object here would take the whole page down on load. Call it inside a
 * server component, route handler or server action.
 */
export function serverFeatures() {
  return {
    discordLogin: !!env.DISCORD_CLIENT_ID && !!env.DISCORD_CLIENT_SECRET,
    discordBot: !!env.DISCORD_BOT_TOKEN,
    database: !!env.DATABASE_URL,
    mediaStorage:
      !!env.R2_ACCOUNT_ID &&
      !!env.R2_ACCESS_KEY_ID &&
      !!env.R2_SECRET_ACCESS_KEY &&
      !!env.R2_BUCKET_NAME &&
      !!env.R2_PUBLIC_URL,
    marketOpen: env.MARKET_OPEN === "true",
  } as const;
}

/** Safe to read anywhere: these are NEXT_PUBLIC, so they exist in the browser. */
export const clientFeatures = {
  googleAndEmail: !!env.NEXT_PUBLIC_PRIVY_APP_ID,
  walletConnect: !!env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID,
} as const;

/** Server only, for the same reason as serverFeatures. */
export function missingEnvSummary(): string[] {
  const f = serverFeatures();
  const missing: string[] = [];
  if (!f.database) missing.push("DATABASE_URL — nothing can be stored or read");
  if (!env.NEXTAUTH_SECRET) missing.push("NEXTAUTH_SECRET — sessions and world encryption");
  if (!f.discordLogin) missing.push("DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET — Discord sign-in");
  if (!f.discordBot) missing.push("DISCORD_BOT_TOKEN — Discord events and notifications");
  if (!clientFeatures.googleAndEmail) missing.push("NEXT_PUBLIC_PRIVY_APP_ID — Google and email sign-in; wallets only without it");
  if (!clientFeatures.walletConnect) missing.push("NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID — WalletConnect wallets");
  if (!f.mediaStorage) missing.push("R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_BUCKET_NAME / R2_PUBLIC_URL — image and video uploads");
  return missing;
}
