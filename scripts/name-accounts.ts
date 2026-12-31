/**
 * Give every account without a name one: its Discord name if that is free, otherwise a starting name.
 *
 * Run this once BEFORE `npx prisma db push` on the real database. Names are unique there, and MongoDB
 * counts "no name" as a name, so the push stops with a duplicate key error while two accounts have none.
 * Safe to run again: accounts that have a name are left alone.
 *
 *   npx ts-node --compiler-options '{"module":"commonjs"}' scripts/name-accounts.ts          (only counts)
 *   APPLY=1 npx ts-node --compiler-options '{"module":"commonjs"}' scripts/name-accounts.ts  (writes)
 */
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "crypto";

const prisma = new PrismaClient();
const NAMELESS = { OR: [{ handle: null }, { handle: { isSet: false } }] };

async function main() {
  const people = await prisma.user.findMany({ where: NAMELESS, select: { id: true, username: true } });
  console.log(`${people.length} accounts have no name.`);
  if (!process.env.APPLY) return console.log("Nothing changed. Set APPLY=1 to name them.");
  for (const { id, username } of people) {
    const wanted = (username ?? "").toLowerCase().replace(/[^a-z0-9_]+/g, "_").slice(0, 24);
    const free = wanted.length >= 3 && !(await prisma.user.findFirst({ where: { handle: wanted }, select: { id: true } }));
    // Seven letters after "member_", like startingName() in src/lib/world/new-user.ts.
    await prisma.user.updateMany({ where: { id }, data: { handle: free ? wanted : `member_${randomBytes(4).toString("hex").slice(0, 7)}` } });
  }
  console.log(`Named ${people.length}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
