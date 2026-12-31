/** Names for the oldest boards, which were saved without a title. */
const UNTITLED: Record<string, string> = { gen: "General", b: "Random", bridge: "Newcomers", gov: "Governance & Proposals" };

export const boardTitle = (board: { name: string; title?: string | null }) => board.title || UNTITLED[board.name] || board.name;
