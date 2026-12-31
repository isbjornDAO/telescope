/**
 * The projects board: pure helpers with tests.
 *
 * Columns are the same topics people talk about in Community. The older site
 * stored a `category` from a fixed list; those cards still open, under the
 * nearest topic, and new cards store `topic`.
 */

export const BUILDER_TOPICS = ["energy", "oceans", "forests", "air", "wildlife", "food", "waste", "tech", "gov", "other"] as const;
export const BUILDER_KINDS = ["software", "hardware"] as const;
export const BUILDER_COLUMNS = ["EXPLORING", "BUILDING", "SHIPPING", "LIVE", "PAUSED"] as const;

export type BuilderTopic = (typeof BUILDER_TOPICS)[number];
export type BuilderKind = (typeof BUILDER_KINDS)[number];
export type BuilderColumn = (typeof BUILDER_COLUMNS)[number];

export const TOPIC_LABELS: Record<BuilderTopic, string> = {
  energy: "Energy",
  oceans: "Oceans",
  forests: "Forests and land",
  air: "Air and carbon",
  wildlife: "Wildlife",
  food: "Food and farming",
  waste: "Waste and reuse",
  tech: "Tech and data",
  gov: "Policy",
  other: "Everything else",
};

/** The same topics where there is little room. */
export const TOPIC_SHORT: Record<BuilderTopic, string> = {
  energy: "Energy",
  oceans: "Oceans",
  forests: "Land",
  air: "Air",
  wildlife: "Wildlife",
  food: "Food",
  waste: "Waste",
  tech: "Tech",
  gov: "Policy",
  other: "Other",
};

export const KIND_LABELS: Record<BuilderKind, string> = { software: "Software", hardware: "Hardware" };

/** Where a project's own post goes in Community. */
export const boardOf = (topic: BuilderTopic) => ({ food: "forests", waste: "gen", other: "gen" } as Partial<Record<BuilderTopic, string>>)[topic] ?? topic;

export const COLUMN_LABELS: Record<BuilderColumn, string> = {
  EXPLORING: "Exploring",
  BUILDING: "Building",
  SHIPPING: "Nearly there",
  LIVE: "Live",
  PAUSED: "Paused",
};

const FROM_CATEGORY: Record<string, BuilderTopic> = {
  COMMUNICATION: "tech",
  DATA_INFRASTRUCTURE: "tech",
  PRIVACY_SECURITY: "tech",
  LOCAL_INFRASTRUCTURE: "tech",
  GOVERNANCE: "gov",
  FINANCE: "gov",
  CONSERVATION: "wildlife",
};

export const isBuilderTopic = (v: unknown): v is BuilderTopic => (BUILDER_TOPICS as readonly unknown[]).includes(v);
export const isBuilderKind = (v: unknown): v is BuilderKind => (BUILDER_KINDS as readonly unknown[]).includes(v);
export const isBuilderColumn = (v: unknown): v is BuilderColumn => (BUILDER_COLUMNS as readonly unknown[]).includes(v);

export const topicOf = (p: { topic?: string | null; category: string }): BuilderTopic =>
  isBuilderTopic(p.topic) ? p.topic : FROM_CATEGORY[p.category] ?? "other";

/** Cards by topic. Bear's call: topics are the columns, stage is a tag. */
export function groupByTopic<T extends { topic: BuilderTopic }>(cards: T[]): Record<BuilderTopic, T[]> {
  const out = Object.fromEntries(BUILDER_TOPICS.map((topic) => [topic, [] as T[]])) as Record<BuilderTopic, T[]>;
  for (const card of cards) out[card.topic].push(card);
  return out;
}

export interface Sorted { topic: BuilderTopic; sub: string }
export interface Shelf<T> { sub: string; cards: T[] }
export interface TopicTile<T> { topic: BuilderTopic; count: number; shelves: Shelf<T>[]; cards: T[] }

/** What a topic is sorted into, fullest first. */
export function shelvesOf<T extends { sub: string }>(cards: T[]): Shelf<T>[] {
  const shelves = new Map<string, T[]>();
  for (const card of cards) shelves.set(card.sub, [...(shelves.get(card.sub) ?? []), card]);
  return Array.from(shelves, ([sub, on]) => ({ sub, cards: on })).sort((a, b) => b.cards.length - a.cards.length);
}

/** One tile for each topic that has something in it, biggest first. The counts are what is really there. */
export function topicTiles<T extends Sorted>(cards: T[]): TopicTile<T>[] {
  const groups = groupByTopic(cards);
  return BUILDER_TOPICS.map((topic) => ({ topic, count: groups[topic].length, shelves: shelvesOf(groups[topic]), cards: groups[topic] }))
    .filter((t) => t.count)
    .sort((a, b) => b.count - a.count);
}

/** Every word has to be somewhere in what the project says about itself. */
export function matchesProject(p: Sorted & { title: string; line: string; kind: BuilderKind | null; home?: { town?: string; country: string } }, query: string): boolean {
  const text = [p.title, p.line, TOPIC_LABELS[p.topic], p.sub, p.kind && KIND_LABELS[p.kind], p.home?.town, p.home?.country].join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

/** Two letters for a project without a logo: "Global Fishing Watch" is GF, "farmOS" is Fa. */
export function initialsOf(title: string): string {
  const words = title.split(/[\s\-_.,:;!?/&()'\"]+/).filter(Boolean);
  if (!words.length) return "?";
  if (words.length > 1) return (Array.from(words[0])[0] + Array.from(words[1])[0]).toUpperCase();
  const [first, second = ""] = Array.from(words[0]);
  return first.toUpperCase() + second.toLowerCase();
}

interface Row {
  id: string;
  title: string;
  summary: string;
  topic?: string | null;
  kind?: string | null;
  emoji?: string | null;
  videoUrl?: string | null;
  threadId?: string | null;
  category: string;
  column: string;
  repoUrl: string | null;
  liveUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  owner: { handle: string | null; address: string };
  crew: { name: string; slug: string } | null;
}

/** What the browser gets for one card. */
export const cardView = (p: Row) => ({
  id: p.id,
  title: p.title,
  summary: p.summary,
  topic: topicOf(p),
  kind: isBuilderKind(p.kind) ? p.kind : p.repoUrl || p.liveUrl ? ("software" as const) : null,
  emoji: p.emoji ?? null,
  videoUrl: p.videoUrl ?? null,
  threadId: p.threadId ?? null,
  column: isBuilderColumn(p.column) ? p.column : ("EXPLORING" as const),
  repoUrl: p.repoUrl,
  liveUrl: p.liveUrl,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
  owner: { handle: p.owner.handle, address: p.owner.address },
  crew: p.crew,
});

export type BoardProject = ReturnType<typeof cardView>;
