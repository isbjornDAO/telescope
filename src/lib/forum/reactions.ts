import { hmacHex } from "@/lib/world/crypto";
import { prisma } from "@/lib/prisma";

export interface Reaction { emoji: string; count: number; mine: boolean }

/** How many different emoji one person can leave on one thing. */
export const MAX_EACH = 6;

const STARTS_AS_EMOJI = new RegExp("^(?:\\p{Extended_Pictographic}|\\p{Regional_Indicator}{2}|[0-9#*]\\uFE0F?\\u20E3)", "u");

/** Exactly one emoji, however many code points it takes. Letters, digits and markup never pass. */
export function isEmoji(text: unknown): text is string {
  if (typeof text !== "string" || text.length > 32) return false;
  const [one, more] = Array.from(new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text));
  return Boolean(one) && !more && STARTS_AS_EMOJI.test(text);
}

/** Stored in place of the account, and different for every target, so rows can't be lined up into a person. */
export const reactorKey = (target: string, address: string) => hmacHex("reaction", target, address.toLowerCase());
/** The same for somebody who asks the mods to look at a post. */
export const flaggerKey = (postId: string, address: string) => hmacHex("flag", postId, address.toLowerCase());

interface Row { target: string; emoji: string; who: string }

/** Totals and which are the reader's own. Never who. */
export function tally(rows: Row[], address?: string | null): Map<string, Reaction[]> {
  const people = new Map<string, Map<string, Set<string>>>();
  for (const { target, emoji, who } of rows) {
    const byEmoji = people.get(target) ?? new Map<string, Set<string>>();
    byEmoji.set(emoji, (byEmoji.get(emoji) ?? new Set()).add(who));
    people.set(target, byEmoji);
  }
  return new Map(
    Array.from(people, ([target, byEmoji]) => {
      const me = address ? reactorKey(target, address) : null;
      const list = Array.from(byEmoji, ([emoji, who]) => ({ emoji, count: who.size, mine: me !== null && who.has(me) }));
      return [target, list.sort((a, b) => b.count - a.count)];
    })
  );
}

export async function reactionsOn(targets: string[], address?: string | null) {
  if (!targets.length) return new Map<string, Reaction[]>();
  const rows = await prisma.reaction.findMany({
    where: { target: { in: targets } },
    orderBy: { createdAt: "asc" },
    select: { target: true, emoji: true, who: true },
  });
  return tally(rows, address);
}
