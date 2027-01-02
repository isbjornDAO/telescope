/**
 * Which database this build talks to. A preview is where unfinished work is tried, so it gets a database of its
 * own beside the live one: the same place and the same key, with `_preview` after the name. Nothing tried on a
 * preview can change what people wrote on the live site. `PREVIEW_DATABASE_URL` names another one outright.
 * scripts/ready-database.mjs says the same thing in its own words: change both.
 */
export function previewDatabaseUrl(url: string): string {
  const parts = url.match(/^(mongodb(?:\+srv)?:\/\/[^/]+\/)([^?]*)(\?.*)?$/);
  if (!parts) return url;
  const [, place, name, rest = ""] = parts;
  return name.endsWith("_preview") ? url : `${place}${name || "test"}_preview${rest}`;
}

export function databaseUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const url = env.DATABASE_URL;
  if (!url || env.VERCEL_ENV !== "preview") return url;
  return env.PREVIEW_DATABASE_URL || previewDatabaseUrl(url);
}
