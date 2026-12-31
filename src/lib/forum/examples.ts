import { prisma } from "@/lib/prisma";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { isLiveSite } from "@/lib/live-site";
import { OURS } from "@/lib/partners";
import { WorldError } from "@/lib/world/errors";
import { subjectTime, teamUpdates, type Subject } from "./about";
import type { Author } from "./authors";
import type { Helper } from "./communities";
import { updateView } from "./official";
import type { Place } from "./stream";
import type { Conversation, PostKind, PostView, StreamItem, StreamPage, ThreadView } from "./types";

/**
 * Examples, so an empty preview shows what a busy Community looks like. The people are made up, plainly so.
 * The videos, the news and the organisations' own pages are real and only linked. Nothing here is ever saved,
 * searched or answered: the ids are not database ids, so every way of writing says "not here".
 *
 * They show only off the live site, and only when there is not one real post, or no database to ask.
 */
export const examplesAllowed = () => !isLiveSite();

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Bears from public/puppets/images. */
const PEOPLE = {
  pip: ["Pip Thermometer", 35],
  fern: ["Fern Fieldnote", 7],
  kelp: ["Captain Kelp", 42],
  moss: ["Professor Moss", 29],
  duck: ["Dot Puddle", 51],
  spanner: ["Sprocket McFix", 36],
  byte: ["Barnaby Byte", 40],
  bun: ["Crumb Compost", 60],
} as const;
type Who = keyof typeof PEOPLE;

interface Example {
  by: Who;
  board: string;
  /** Hours before the start of today, so the times hold still while a page is open. */
  ago: number;
  says: string;
  title?: string;
  about?: string;
  kind?: PostKind;
  likes: [string, number][];
  replies?: [Who, string][];
}

const EXAMPLES: Example[] = [
  { by: "pip", board: "air", ago: 1, says: "Air sensor number three is up on the school fence. The first two disagree with each other, so now they have a referee.", likes: [["👏", 14], ["💚", 6]], replies: [["moss", "Put all three side by side for a day first. Then you know how far apart they really are."], ["pip", "Doing that this weekend, thank you."]] },
  { by: "kelp", board: "oceans", ago: 3, says: "Watched this with the lights off. Three months without a sunrise and she still goes out every day.\n\nPolar Night Begins︱3 Months of Darkness on Svalbard, by Cecilia Blomdahl\nhttps://www.youtube.com/watch?v=M9UB_cwALLw", likes: [["💚", 31], ["🌍", 9]], replies: [["duck", "The blue light around noon. I had no idea."]] },
  { by: "spanner", board: "tech", ago: 7, title: "River level sensor, week four", kind: "build", says: "It has now survived a flood, a curious dog and my soldering. Battery is at 80 percent. Next I want it to send a text when the water rises.", likes: [["👏", 22], ["🔥", 8]], replies: [["byte", "What are you using for the radio? Mine drops out in the rain."], ["spanner", "LoRa, up on a pole. Height helped more than anything."]] },
  { by: "fern", board: "forests", ago: 20, says: "Forty two people, three hundred small trees and one very muddy Saturday. We go back in spring to count how many made it.", likes: [["💚", 38], ["👏", 12]], replies: [["bun", "Please post the count, even if it is a sad one."]] },
  { by: "moss", board: "oceans", ago: 30, says: "Good one to show a class. It explains how you find a boat that does not want to be found.\n\nNew Data and AI Reveal the Industrialization of the Seas, by Global Fishing Watch\nhttps://www.youtube.com/watch?v=P63bxmbOw-o", about: "org:fishing", likes: [["🤔", 11], ["👍", 17]] },
  { by: "bun", board: "gen", ago: 44, says: "Our repair cafe fixed eleven things tonight. Four lamps, two toasters, a radio and some very loved headphones. What do you do with the ones you cannot fix?", likes: [["👏", 19]], replies: [["spanner", "Strip them for parts. Screws and switches are gold."]] },
  { by: "duck", board: "bridge", ago: 60, says: "New here. I would like to measure something useful from my balcony. Where would you start, with air, noise or rain?", likes: [["👍", 9]], replies: [["pip", "Rain. A jar and a ruler gets you going today."]] },
  { by: "byte", board: "energy", ago: 80, says: "I follow Ember here for the electricity data.\nhttps://x.com/ember_energy", about: "org:ember", likes: [["👍", 7]] },
  { by: "duck", board: "wildlife", ago: 120, says: "I complained about drizzle this morning. Then I saw this.\n\nMASSIVE storm hit Svalbard for Christmas, by Cecilia Blomdahl\nhttps://www.youtube.com/watch?v=LD8iYMoy2qI", likes: [["🌍", 13], ["💚", 10]] },
  { by: "fern", board: "forests", ago: 170, says: "Restor is on LinkedIn too, if that is where you spend your lunch break.\nhttps://www.linkedin.com/company/restor-eco", about: "org:restor", likes: [["👍", 5]] },
  { by: "kelp", board: "oceans", ago: 230, says: "A short one on how ships are tracked.\n\nGlobal Fishing Watch on Vessel Tracking\nhttps://www.youtube.com/watch?v=R8KyteEpbKs", about: "org:fishing", likes: [["🌊", 16]] },
];

/** The one who shows what the blue tick looks like. The words beside it say it is an example. */
const SCIENTIST: Who = "moss";
const authorOf = (who: Who): Author => ({
  name: PEOPLE[who][0],
  address: null,
  avatar: `/puppets/images/${PEOPLE[who][1]}.png`,
  level: null,
  verified: who === SCIENTIST ? { team: OURS[0], name: "Isbjorn", role: "Example scientist" } : null,
  badges: [],
});

function threadView(e: Example, i: number, today: number): { thread: ThreadView; posts: PostView[] } {
  const id = `example-${i + 1}`;
  const start = today - e.ago * HOUR;
  const post = (who: Who, comment: string, n: number): PostView => ({
    id: `${id}-${n}`,
    comment,
    imageHash: null,
    createdAt: new Date(start + n * 60_000).toISOString(),
    author: authorOf(who),
    seed: `example-${who}`,
    starter: n === 0,
    mine: false,
    replyTo: null,
    audienceLabel: null,
    reactions: n ? [] : e.likes.map(([emoji, count]) => ({ emoji, count, mine: false })),
  });
  const posts = [post(e.by, e.says, 0), ...(e.replies ?? []).map(([who, says], n) => post(who, says, n + 1))];
  return {
    thread: {
      type: "thread",
      id,
      at: posts[posts.length - 1].createdAt,
      subject: e.title ?? null,
      about: e.about ?? null,
      board: { name: e.board, title: FORUM_BOARDS.find((b) => b.name === e.board)!.title },
      pinned: false,
      posts: posts.length,
      first: posts[0],
      latest: posts.slice(1).slice(-2),
      audienceLabel: null,
      reactions: [],
      event: null,
      kind: e.kind ?? null,
      linked: null,
      official: e.by === SCIENTIST,
      confirmed: false,
      canReply: false,
      example: true,
    },
    posts,
  };
}

/** Who would help run the place, until somebody real does. */
export const EXAMPLE_OPS: Helper[] = (
  [["moss", "Community manager", []], ["kelp", "Mod", ["oceans", "wildlife"]], ["fern", "Mod", ["forests"]]] as [Who, string, string[]][]
).map(([who, role, boards]) => ({ name: PEOPLE[who][0], address: `example-${who}`, avatar: `/puppets/images/${PEOPLE[who][1]}.png`, role, boards }));

const startOfToday = () => Math.floor(Date.now() / DAY) * DAY;
const conversations = () => EXAMPLES.map((e, i) => threadView(e, i, startOfToday()));

export interface Ask { board?: string | null; teams?: string[] | null; boards?: string[]; place?: Place | null; kind?: PostKind | null; building?: boolean; before?: Date | null }

const talk = ({ board, teams, boards, place, kind, building }: Ask): StreamItem[] =>
  place === "news" || place === "experts"
    ? []
    : conversations()
        .map(({ thread }) => thread)
        .filter((t) => (place !== "official" || t.official) && (!board || t.board.name === board) && (!teams || teams.includes(t.about?.split(":")[1] ?? "") || boards?.includes(t.board.name)) && (!kind || t.kind === kind) && (!building || t.kind === "build"));

/** One real piece of news with nothing around it, for when there is no database to ask. */
export const exampleNews = (s: Subject) => ({ ...updateView(s, subjectTime(s), [], {}, new Set()), canReply: false, example: true as const });

const NEWS = 5;
/** The newest from each organisation. */
function news({ board, teams, place, kind, building }: Ask): StreamItem[] {
  if (kind || building || place === "people" || place === "experts") return [];
  const all = teamUpdates({ board, teams, today: new Date().toISOString().slice(0, 10) }).filter((s) => s.kind === "news");
  const some = teams ? all : all.filter((s, i) => all.findIndex((x) => x.team.id === s.team.id) === i);
  return some.slice(0, teams || place ? undefined : NEWS).map(exampleNews);
}

const newestFirst = (items: StreamItem[]) => items.sort((a, b) => b.at.localeCompare(a.at));

/** The stream when there is no database. All on one page. */
export const examplePage = (ask: Ask): StreamPage => ({ items: ask.before ? [] : newestFirst([...talk(ask), ...news(ask)]), next: null, examples: true });

/** Puts the made-up posts among the real news on this page, each at its own time, so none is shown twice further down. */
export function withExamples(page: StreamPage, ask: Ask): StreamPage {
  const before = ask.before?.toISOString();
  const here = talk(ask).filter((t) => (!before || t.at < before) && (!page.next || t.at >= page.next));
  return here.length ? { ...page, items: newestFirst([...page.items, ...here]), examples: true } : page;
}

/** One made-up conversation, whole. */
export const exampleThread = (id: string): Conversation | undefined => conversations().find(({ thread }) => thread.id === id);

/** True once anybody has posted anything. */
export const hasPosts = async () => Boolean(await prisma.post.findFirst({ select: { id: true } }));

const WAIT = 5_000;
const REST = 30_000;
let downUntil = 0;

/**
 * Asks the database, and on a preview without one answers with examples in its place. A database that does not
 * answer takes half a minute to say so, so a preview stops waiting much sooner and then leaves it alone for a bit.
 */
export async function orExamples<T>(ask: () => Promise<T>, examples: () => T): Promise<T> {
  if (!examplesAllowed()) return ask();
  if (!process.env.DATABASE_URL || Date.now() < downUntil) return examples();
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([ask(), new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error("The database did not answer in time.")), WAIT)))]);
  } catch (error) {
    if (error instanceof WorldError) throw error;
    console.error("Showing examples: the database did not answer.", error);
    downUntil = Date.now() + REST;
    return examples();
  } finally {
    clearTimeout(timer);
  }
}
