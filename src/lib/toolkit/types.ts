import type { Shelf, ToolKind } from "./core";

/** What the client gets for one tool. Never carries who voted or checked. */
export interface ToolView {
  slug: string;
  name: string;
  url: string;
  kind: ToolKind;
  shelf: Shelf;
  tags: string[];
  summary: string;
  avalanche: boolean;
  upvotes: number;
  checks: number;
  /** Distinct wallets whose agent said this tool helped. */
  agentReports: number;
  uses7d: number;
  usesPrev7d: number;
  comments: number;
  threadId: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  score: number;
  /** The reader's own state; false for signed-out readers. */
  voted: boolean;
  checkedByMe: boolean;
  mine: boolean;
}

export interface ToolTalk {
  id: string;
  toolSlug: string;
  toolName: string;
  author: string;
  comment: string;
  createdAt: string;
}

export interface ToolkitPayload {
  sample: boolean;
  tools: ToolView[];
  totals: { tools: number; uses7d: number; checked: number; talk24h: number };
  talk: ToolTalk[];
}
