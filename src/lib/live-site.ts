/**
 * The site everyone visits, not a preview or somebody's own computer. Works in the browser too: next.config.mjs bakes
 * the name in. When nothing says which one this is, a finished build counts as live, because showing too little is
 * better than showing something made up, or somebody who has not agreed.
 */
export function isLiveSite(): boolean {
  const where = process.env.VERCEL_ENV || process.env.NEXT_PUBLIC_VERCEL_ENV;
  return where ? where === "production" : process.env.NODE_ENV === "production";
}
