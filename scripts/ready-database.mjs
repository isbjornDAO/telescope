/**
 * Brings the live database in line with prisma/schema.prisma just before the live site is built.
 *
 * On the live site, with MongoDB, this makes missing collections and indexes and never touches what people wrote.
 * A preview does the same to its own database, never the live one (src/lib/database-url.ts says which that is).
 * It never stops a build: the site runs without a new index, and the log below says what went wrong.
 */
import { spawnSync } from "node:child_process";

const live = process.env.VERCEL_ENV === "production";
if ((!live && process.env.VERCEL_ENV !== "preview") || !process.env.DATABASE_URL) {
  console.log("Database left as it is: this build is neither the live site nor a preview.");
  process.exit(0);
}

// The same rule as previewDatabaseUrl in src/lib/database-url.ts: change both.
function previewUrl(url) {
  const parts = url.match(/^(mongodb(?:\+srv)?:\/\/[^/]+\/)([^?]*)(\?.*)?$/);
  if (!parts) return null;
  const [, place, name, rest = ""] = parts;
  return name.endsWith("_preview") ? url : `${place}${name || "test"}_preview${rest}`;
}

function run(what, args, env = {}) {
  console.log(`${what}...`);
  const { status, stdout, stderr } = spawnSync("npx", args, { encoding: "utf8", timeout: 240_000, env: { ...process.env, ...env } });
  // Prisma names the database it is talking to. That stays out of the log.
  const said = `${stdout}${stderr}`.split("\n").filter((line) => line.trim() && !/^(Datasource|Environment|Prisma schema)|mongodb(\+srv)?:/.test(line));
  console.log(said.join("\n"));
  if (status !== 0) console.error(`${what} did not finish. The site still works, but look at this.`);
  return status === 0;
}

if (live) {
  // Names are unique, and MongoDB counts "no name" as a name, so everyone needs one before the indexes are made.
  run("Naming accounts that have no name", ["ts-node", "--compiler-options", '{"module":"commonjs"}', "scripts/name-accounts.ts"], { APPLY: "1" }) &&
    run("Making new collections and indexes", ["prisma", "db", "push", "--skip-generate"]);
} else {
  const own = process.env.PREVIEW_DATABASE_URL || previewUrl(process.env.DATABASE_URL);
  // Without a database of its own a preview gets no push at all: the live one is never the fallback.
  if (own) run("Making the preview's own collections and indexes", ["prisma", "db", "push", "--skip-generate"], { DATABASE_URL: own });
  else console.log("Database left as it is: no preview database could be named.");
}
