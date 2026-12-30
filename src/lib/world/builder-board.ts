/**
 * The projects board: pure helpers with tests.
 *
 * Columns are the same topics people talk about in Community. The older site
 * stored a `category` from a fixed list; those cards still open, under the
 * nearest topic, and new cards store `topic`.
 */

export const BUILDER_TOPICS = ["energy", "oceans", "forests", "air", "wildlife", "tech", "gov", "other"] as const;
export const BUILDER_COLUMNS = ["EXPLORING", "BUILDING", "SHIPPING", "LIVE", "PAUSED"] as const;

export type BuilderTopic = (typeof BUILDER_TOPICS)[number];
export type BuilderColumn = (typeof BUILDER_COLUMNS)[number];

export const TOPIC_LABELS: Record<BuilderTopic, string> = {
  energy: "Energy",
  oceans: "Oceans",
  forests: "Forests and land",
  air: "Air and carbon",
  wildlife: "Wildlife",
  tech: "Tech and data",
  gov: "Policy",
  other: "Everything else",
};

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
export const isBuilderColumn = (v: unknown): v is BuilderColumn => (BUILDER_COLUMNS as readonly unknown[]).includes(v);

export const topicOf = (p: { topic?: string | null; category: string }): BuilderTopic =>
  isBuilderTopic(p.topic) ? p.topic : FROM_CATEGORY[p.category] ?? "other";

/** Cards by topic. Bear's call: topics are the columns, stage is a tag. */
export function groupByTopic<T extends { topic: BuilderTopic }>(cards: T[]): Record<BuilderTopic, T[]> {
  const out = Object.fromEntries(BUILDER_TOPICS.map((topic) => [topic, [] as T[]])) as Record<BuilderTopic, T[]>;
  for (const card of cards) out[card.topic].push(card);
  return out;
}

interface Row {
  id: string;
  title: string;
  summary: string;
  topic?: string | null;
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
  column: isBuilderColumn(p.column) ? p.column : ("EXPLORING" as const),
  repoUrl: p.repoUrl,
  liveUrl: p.liveUrl,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
  owner: { handle: p.owner.handle, address: p.owner.address },
  crew: p.crew,
});
