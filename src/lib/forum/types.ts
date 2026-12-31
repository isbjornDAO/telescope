import type { Linked } from "./about";
import type { Author } from "./authors";
import type { Reaction } from "./reactions";

/** What the browser gets. Nothing here says who wrote an anonymous post, or who reacted. */
export interface PostView {
  id: string;
  comment: string;
  imageHash: string | null;
  createdAt: string;
  author: Author;
  /** Picks the drawn face. Never a wallet when the author is anonymous. */
  seed: string;
  /** Written by whoever started the thread, and signed. */
  starter: boolean;
  mine: boolean;
  /** The post in this conversation that it answers. */
  replyTo: string | null;
  /** Set when only some people can read it. */
  audienceLabel: string | null;
  reactions: Reaction[];
}

export interface WithheldView {
  id: string;
  withheld: true;
  requirement: string;
}

export interface ThreadView {
  type: "thread";
  id: string;
  /** Last time somebody said something. */
  at: string;
  subject: string | null;
  /** A key from lib/forum/about.ts. */
  about: string | null;
  board: { name: string; title: string };
  /** A mod keeps it at the top of its community. */
  pinned: boolean;
  /** Everything said in it, the first post included. */
  posts: number;
  first: PostView | null;
  /** The newest posts, oldest of them first. Never repeats the first post. */
  latest: PostView[];
  audienceLabel: string | null;
  /** On the news, trip or story itself. */
  reactions: Reaction[];
  /** The live event this conversation belongs to. */
  event: EventView | null;
  kind: PostKind | null;
  /** Filled in when `about` is a post an admin linked in. */
  linked: Linked | null;
}

export type PostKind = "build" | "compete";

/** A live event, as everyone sees it. */
export interface EventView {
  id: string;
  title: string;
  text: string;
  startsAt: string;
  endsAt: string;
  guest: string | null;
  team: string | null;
  streamUrl: string | null;
  threadId: string;
}

/** Something a team published that nobody has talked about yet. */
export interface UpdateView {
  type: "update";
  key: string;
  at: string;
  reactions: Reaction[];
  linked: Linked | null;
}

export type StreamItem = ThreadView | UpdateView;
export interface StreamPage { items: StreamItem[]; next: string | null }
export interface Conversation { thread: ThreadView; posts: (PostView | WithheldView)[] }
/** The same, looked up by what it is about. Nobody may have started talking yet. */
export interface AboutView { item: StreamItem; posts: (PostView | WithheldView)[] }
