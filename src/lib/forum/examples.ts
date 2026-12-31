import { prisma } from "@/lib/prisma";
import { FORUM_BOARDS } from "@/lib/forum-boards";
import { isLiveSite } from "@/lib/live-site";
import { OURS } from "@/lib/partners";
import { medalsFrom, ringOf } from "@/lib/trophies";
import { WorldError } from "@/lib/world/errors";
import { subjectTime, teamUpdates, type Subject } from "./about";
import type { Author } from "./authors";
import type { Helper } from "./communities";
import { shared } from "./example-people";
import { updateView } from "./official";
import type { Place } from "./stream";
import type { Conversation, PostKind, PostView, StreamItem, StreamPage, ThreadView } from "./types";

/**
 * Examples, so an empty preview shows what a busy Community looks like. The people who post are made up, plainly so.
 * The videos, the news, the organisations' own pages and posts, and the pieces by real climate people
 * (example-people.ts) are real and only linked. Nothing here is ever saved, searched or answered: the ids are not database ids, so every
 * way of writing says "not here".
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

/**
 * What each bear would have on the shelf, counted in the order of TROPHIES, so a preview shows every ring:
 * two gold, two silver, two bronze, one newcomer with none, and the scientist whose ring is blue. Made up like the rest.
 */
const SHELVES: Record<Who, number[]> = {
  pip: [0, 0, 0, 30, 0, 3],
  fern: [0, 1, 1, 26, 1, 7],
  kelp: [1, 3, 3, 110, 4, 12],
  moss: [2, 1, 10, 41, 10, 6],
  duck: [0, 0, 0, 2, 0, 1],
  spanner: [1, 6, 3, 12, 0, 4],
  byte: [0, 1, 0, 8, 0, 2],
  bun: [0, 0, 0, 6, 1, 2],
};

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

/**
 * The bears pass on a piece by a real climate person. What a bear says is about the bear, never about what the piece
 * says. The person is named only as its maker, never as somebody here. These come after the rest, so the ids above stay.
 */
const SHARES: Example[] = [
  { by: "duck", board: "bridge", ago: 2, says: `A friend sent me this and said to start here.\n\n${shared("katharine-hayhoe")}`, likes: [["💚", 12]] },
  { by: "pip", board: "gen", ago: 5, says: `Reading this with the class on Monday.\n\n${shared("joyce-kimutai")}`, likes: [["👍", 15], ["🌍", 6]], replies: [["bun", "Tell us what they ask."]] },
  { by: "kelp", board: "wildlife", ago: 9, says: `Best title of any talk I have watched this year.\n\n${shared("alysa-mccall")}`, likes: [["💚", 27], ["👏", 9]], replies: [["duck", "Now I have to know what you do."], ["kelp", "Watch it. I am not telling."]] },
  { by: "spanner", board: "gen", ago: 14, says: `It went out live. I am catching up on the recording tonight.\n\n${shared("daniel-swain")}`, likes: [["👍", 18]] },
  { by: "byte", board: "gov", ago: 26, says: `Bring a notebook for this one.\n\n${shared("david-obura")}`, likes: [["🤔", 9], ["👍", 11]] },
  { by: "fern", board: "forests", ago: 36, says: `Tea made, phone face down, watching this tonight.\n\n${shared("farwiza-farhan")}`, likes: [["💚", 21], ["👏", 7]] },
  { by: "byte", board: "wildlife", ago: 50, says: `Saved for the next time somebody quotes that number at me.\n\n${shared("hannah-ritchie")}`, likes: [["👍", 16], ["🤔", 8]] },
  { by: "kelp", board: "oceans", ago: 66, says: `The ocean is at my doorstep too, so this goes on tonight.\n\n${shared("roxy-mathew-koll")}`, likes: [["🌊", 14], ["💚", 5]] },
  { by: "bun", board: "wildlife", ago: 90, says: `Putting this on at the repair cafe while we work.\n\n${shared("gladys-kalema-zikusoka")}`, likes: [["💚", 17]], replies: [["spanner", "Save me a seat and a soldering iron."]] },
  { by: "pip", board: "tech", ago: 104, says: `Those stripes stop me every time.\n\n${shared("ed-hawkins")}`, likes: [["🔥", 9], ["👍", 12]] },
  { by: "fern", board: "forests", ago: 136, says: `Slow reading for me, so I am doing a few pages a night.\n\n${shared("bernardo-flores")}`, likes: [["👍", 8], ["🤔", 6]] },
  { by: "duck", board: "gen", ago: 150, says: `Sent this to my family group chat. No regrets so far.\n\n${shared("sarah-perkins-kirkpatrick")}`, likes: [["👍", 13]] },
  { by: "bun", board: "gov", ago: 190, says: `An older talk, new to me. Glad it found me.\n\n${shared("hindou-oumarou-ibrahim")}`, likes: [["💚", 19], ["👏", 6]] },
  { by: "spanner", board: "oceans", ago: 210, says: `Weekend homework. I had to look up half the words and I am fine with that.\n\n${shared("moleni-tuuholoaki")}`, likes: [["👍", 7]] },
  { by: "duck", board: "wildlife", ago: 250, says: `I had never heard of this bird until last week. Now I have opinions.\n\n${shared("purnima-devi-barman")}`, likes: [["💚", 15], ["👏", 5]] },
];

/**
 * Posts on X and LinkedIn that the bears pass on. Each is a real post on an organisation's own account, found by
 * Research on 31 December 2026 as a search result: neither site lets a program open a post. So only the address is
 * kept. No words of the post are, and what a bear says beside it is about the bear, never about what the post says.
 */
export const PASSED_ON = {
  ships: "https://x.com/GlobalFishWatch/status/2132887501714940146",
  ozone: "https://x.com/CopernicusECMWF/status/2130239512362066294",
  solar: "https://x.com/ember_energy/status/2114265715846819983",
  power: "https://www.linkedin.com/posts/ourworldindata_what-is-the-largest-source-of-electricity-activity-7468994078702202880-xcmT",
  restor: "https://www.linkedin.com/posts/restor-eco_restor-global-hub-for-nature-restoration-activity-7132361699445084161-jV9w",
} as const;

/**
 * These come last of all, so every id above stays. A press on the card opens the post in its own site's frame.
 * The first from each site is lively enough to lead the timeline, so a preview shows both kinds at once.
 */
const PASSED: Example[] = [
  { by: "kelp", board: "oceans", ago: 1, says: `Keeping this one for the next argument down at the harbour.\n${PASSED_ON.ships}`, about: "org:fishing", likes: [["🌊", 31], ["👍", 14]], replies: [["fern", "Save me a seat at that argument."], ["kelp", "Bring biscuits."]] },
  { by: "pip", board: "air", ago: 11, says: `My class asked to see this three times. I said yes three times.\n${PASSED_ON.ozone}`, likes: [["🌍", 16], ["👏", 5]], replies: [["duck", "Make that four. I am watching it again."]] },
  { by: "byte", board: "energy", ago: 16, says: `Sent this to my cousin, who puts panels on roofs for a living.\n${PASSED_ON.solar}`, about: "org:ember", likes: [["🔥", 11], ["👍", 9]] },
  { by: "spanner", board: "energy", ago: 2, says: `The one I send when somebody asks where their electricity comes from.\n${PASSED_ON.power}`, likes: [["👍", 29], ["🌍", 15]], replies: [["pip", "Borrowing this for Monday's class."]] },
  { by: "fern", board: "forests", ago: 40, says: `An old one, from 2023. It is still how I explain Restor to people.\n${PASSED_ON.restor}`, about: "org:restor", likes: [["💚", 12]] },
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
  trophies: medalsFrom(SHELVES[who]),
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
).map(([who, role, boards]) => ({ name: PEOPLE[who][0], address: `example-${who}`, avatar: `/puppets/images/${PEOPLE[who][1]}.png`, role, boards, ring: ringOf(who === SCIENTIST, medalsFrom(SHELVES[who]).medals) }));

const startOfToday = () => Math.floor(Date.now() / DAY) * DAY;
const conversations = () => [...EXAMPLES, ...SHARES, ...PASSED].map((e, i) => threadView(e, i, startOfToday()));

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
