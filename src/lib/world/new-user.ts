import { randomInt } from "crypto";
import { Prisma, type User } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
export const STARTING = "member_";

/**
 * A name to start with, until they pick their own.
 *
 * Not decoration: names are unique in the database, and MongoDB counts "no name" as a name, so only
 * one account can go without. The next person to arrive would be turned away.
 */
export const startingName = () => STARTING + Array.from({ length: 7 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

export const isStartingName = (handle?: string | null) => !handle || (handle.startsWith(STARTING) && handle.length === STARTING.length + 7);

const taken = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** The only place an account is made. Two tabs signing in at once both get the same one. */
export async function createUser(data: Omit<Prisma.UserCreateInput, "handle">): Promise<User> {
  for (let tries = 0; ; tries++) {
    try {
      return await prisma.user.create({ data: { ...data, handle: startingName() } });
    } catch (e) {
      if (!taken(e) || tries > 3) throw e;
      const made = await prisma.user.findUnique({ where: { address: data.address } });
      if (made) return made;
    }
  }
}

/** Their Discord name as a name here, if it fits and nobody has it. */
export async function nameFrom(username?: string | null): Promise<string | undefined> {
  const name = username?.toLowerCase().replace(/[^a-z0-9_]+/g, "_").slice(0, 24) ?? "";
  if (name.length < 3 || (await prisma.user.findUnique({ where: { handle: name }, select: { id: true } }))) return undefined;
  return name;
}
