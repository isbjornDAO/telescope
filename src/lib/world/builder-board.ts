/**
 * Builder project kanban invariants — pure helpers with tests.
 */

export const BUILDER_CATEGORIES = [
  "COMMUNICATION",
  "DATA_INFRASTRUCTURE",
  "PRIVACY_SECURITY",
  "LOCAL_INFRASTRUCTURE",
  "GOVERNANCE",
  "FINANCE",
  "CONSERVATION",
  "OTHER",
] as const;

export const BUILDER_COLUMNS = [
  "EXPLORING",
  "BUILDING",
  "SHIPPING",
  "LIVE",
  "PAUSED",
] as const;

export type BuilderCategory = (typeof BUILDER_CATEGORIES)[number];
export type BuilderColumn = (typeof BUILDER_COLUMNS)[number];

export const CATEGORY_LABELS: Record<BuilderCategory, string> = {
  COMMUNICATION: "Communication",
  DATA_INFRASTRUCTURE: "Data infrastructure",
  PRIVACY_SECURITY: "Privacy and security",
  LOCAL_INFRASTRUCTURE: "Local infrastructure",
  GOVERNANCE: "Governance",
  FINANCE: "Finance",
  CONSERVATION: "Conservation",
  OTHER: "Other",
};

export const COLUMN_LABELS: Record<BuilderColumn, string> = {
  EXPLORING: "Exploring",
  BUILDING: "Building",
  SHIPPING: "Shipping",
  LIVE: "Live",
  PAUSED: "Paused",
};

export function isBuilderCategory(v: string): v is BuilderCategory {
  return (BUILDER_CATEGORIES as readonly string[]).includes(v);
}

export function isBuilderColumn(v: string): v is BuilderColumn {
  return (BUILDER_COLUMNS as readonly string[]).includes(v);
}

/** Group cards into category → cards. Bear's call: categories are the columns, stage is a tag. */
export function groupByCategory<T extends { category: BuilderCategory }>(
  cards: T[]
): Record<BuilderCategory, T[]> {
  const out = Object.fromEntries(
    BUILDER_CATEGORIES.map((category) => [category, [] as T[]])
  ) as Record<BuilderCategory, T[]>;
  for (const card of cards) out[card.category].push(card);
  return out;
}
