/**
 * Brings the live database in line with prisma/schema.prisma just before the live site is built.
 *
 * Only for the live site: previews read the same database and may carry an unfinished schema. With MongoDB this
 * makes missing collections and indexes and never touches what people wrote. It never stops a build: the site
 * runs without a new index, and the log below says what went wrong.
 */
import { spawnSync } from "node:child_process";

if (process.env.VERCEL_ENV !== "production" || !process.env.DATABASE_URL) {
  console.log("Database left as it is: this is not the live site's build.");
  process.exit(0);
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

// Names are unique, and MongoDB counts "no name" as a name, so everyone needs one before the indexes are made.
run("Naming accounts that have no name", ["ts-node", "--compiler-options", '{"module":"commonjs"}', "scripts/name-accounts.ts"], { APPLY: "1" }) &&
  run("Making new collections and indexes", ["prisma", "db", "push", "--skip-generate"]);
