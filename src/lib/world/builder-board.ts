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

/** What a project is. The parts of the bar on each topic's card. "people" is anything listed by somebody here. */
export const BUILDER_PARTS = ["data", "maps", "models", "apps", "sensors", "machines", "people"] as const;

export type BuilderPart = (typeof BUILDER_PARTS)[number];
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

export const PART_LABELS: Record<BuilderPart, string> = {
  data: "Open data",
  maps: "Maps",
  models: "Models",
  apps: "Apps",
  sensors: "Sensors",
  machines: "Machines",
  people: "From people here",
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

export interface Sorted { topic: BuilderTopic; part: BuilderPart }
export interface TopicTile<T> { topic: BuilderTopic; count: number; parts: { part: BuilderPart; count: number }[]; cards: T[] }

/** One tile for each topic that has something in it, biggest first. The counts are what is really there. */
export function topicTiles<T extends Sorted>(cards: T[]): TopicTile<T>[] {
  const groups = groupByTopic(cards);
  return BUILDER_TOPICS.map((topic) => ({
    topic,
    count: groups[topic].length,
    parts: BUILDER_PARTS.map((part) => ({ part, count: groups[topic].filter((c) => c.part === part).length }))
      .filter((p) => p.count)
      .sort((a, b) => b.count - a.count),
    cards: groups[topic],
  }))
    .filter((t) => t.count)
    .sort((a, b) => b.count - a.count);
}

/** Splits the tiles, in order, into rows of about the same total, so the map keeps true sizes on a phone. */
export function mapRows<T extends { count: number }>(tiles: T[], rows: number): { count: number; tiles: T[] }[] {
  const out: { count: number; tiles: T[] }[] = [];
  let left = tiles.reduce((sum, t) => sum + t.count, 0);
  let i = 0;
  for (let row = rows; row > 0 && i < tiles.length; row--) {
    const aim = left / row;
    const here = { count: tiles[i].count, tiles: [tiles[i++]] };
    // Take the next one only if that lands closer to an even share.
    while (i < tiles.length && (row === 1 || Math.abs(here.count + tiles[i].count - aim) < Math.abs(here.count - aim))) {
      here.count += tiles[i].count;
      here.tiles.push(tiles[i++]);
    }
    left -= here.count;
    out.push(here);
  }
  return out;
}

/** Every word has to be somewhere in what the project says about itself. */
export function matchesProject(p: Sorted & { title: string; line: string; kind: BuilderKind | null }, query: string): boolean {
  const text = [p.title, p.line, TOPIC_LABELS[p.topic], PART_LABELS[p.part], p.kind && KIND_LABELS[p.kind]].join(" ").toLowerCase();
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
