/** Just enough of Prisma, over plain arrays, to run the forum's real queries in a test. */
type Row = Record<string, any>;

function matches(value: any, want: any): boolean {
  if (want === null || typeof want !== "object" || want instanceof Date) return value === want;
  return Object.entries(want).every(([op, w]: [string, any]) => {
    if (op === "in") return want.mode ? w.some((x: string) => x.toLowerCase() === String(value).toLowerCase()) : w.includes(value);
    if (op === "notIn") return !w.includes(value);
    if (op === "lt") return value < w;
    if (op === "gte") return value >= w;
    if (op === "lte") return value <= w;
    if (op === "not") return !matches(value ?? null, w);
    if (op === "startsWith") return typeof value === "string" && value.startsWith(w);
    if (op === "contains") return typeof value === "string" && value.toLowerCase().includes(w.toLowerCase());
    if (op === "equals") return String(value).toLowerCase() === String(w).toLowerCase();
    if (op === "mode") return true;
    if (op === "some") return value.some((v: Row) => holds(v, w));
    return value != null && matches(value[op], w);
  });
}

function holds(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === "OR") return want.some((w: Row) => holds(row, w));
    if (key === "NOT") return !holds(row, want);
    if (key === "AND") return want.every((w: Row) => holds(row, w));
    if (key.includes("_")) return holds(row, want);
    return matches(row[key], want);
  });
}

let ids = 0;
export const newId = () => (++ids).toString(16).padStart(24, "0");

export function table(rows: Row[], extend: (row: Row, include: Row) => Row = (r) => r, defaults: Row = {}) {
  const find = ({ where, orderBy, take, include, select }: Row = {}) => {
    let out = rows.map((r) => extend(r, include ?? select ?? {})).filter((r) => holds(r, where));
    const [by, way] = Object.entries(orderBy ?? {})[0] ?? [];
    if (by) out = [...out].sort((a, b) => (a[by] < b[by] ? -1 : a[by] > b[by] ? 1 : 0) * (way === "desc" ? -1 : 1));
    return take ? out.slice(0, take) : out;
  };
  const change = (row: Row, data: Row) => {
    for (const [k, v] of Object.entries(data)) row[k] = v && typeof v === "object" && "increment" in v ? row[k] + v.increment : v && typeof v === "object" && "decrement" in v ? row[k] - v.decrement : v;
    return row;
  };
  const create = async ({ data }: Row) => {
    const row = { id: newId(), createdAt: new Date(), ...defaults, ...data };
    rows.push(row);
    return row;
  };
  const raw = (where: Row) => rows.find((r) => holds(r, where));
  return {
    rows,
    findMany: async (q?: Row) => find(q),
    findFirst: async (q: Row) => find(q)[0] ?? null,
    findUnique: async (q: Row) => find(q)[0] ?? null,
    findUniqueOrThrow: async (q: Row) => find(q)[0],
    groupBy: async ({ by, where }: Row) => {
      const groups = new Map<string, Row>();
      for (const r of rows.filter((r) => holds(r, where))) {
        const key = JSON.stringify(by.map((k: string) => r[k]));
        const group = groups.get(key) ?? { ...Object.fromEntries(by.map((k: string) => [k, r[k]])), _count: { _all: 0 } };
        group._count._all++;
        groups.set(key, group);
      }
      return Array.from(groups.values());
    },
    count: async (q: Row) => find(q).length,
    create,
    update: async ({ where, data }: Row) => change(raw(where)!, data),
    upsert: async ({ where, create: data, update }: Row) => {
      const had = raw(where);
      return had ? change(had, update) : create({ data });
    },
    updateMany: async ({ where, data }: Row) => ({ count: rows.filter((r) => holds(r, where)).map((r) => change(r, data)).length }),
    deleteMany: async ({ where }: Row) => {
      const kept = rows.filter((r) => !holds(r, where));
      rows.splice(0, rows.length, ...kept);
    },
  };
}

/** Boards, threads, posts, reactions and people, joined the way the schema joins them. */
export function forumDb() {
  const post = table([], (p, inc) => (inc.thread ? { ...p, thread: joined(p.threadId) } : p));
  const board = table([]);
  const postsIn = (id: string) => post.rows.filter((p) => p.threadId === id).sort((a, b) => a.createdAt - b.createdAt);
  const joined = (id: string) => {
    const t = thread.rows.find((r) => r.id === id)!;
    return { ...t, board: board.rows.find((b) => b.id === t.boardId), _count: { posts: postsIn(id).length } };
  };
  const thread = table([], (t) => ({ ...joined(t.id), posts: postsIn(t.id) }));
  const db: Row = { board, thread, post, reaction: table([]), postFlag: table([], undefined, { settled: false }), user: table([]), builderProject: table([]), linkedPost: table([]), liveEvent: table([]), impactEntry: table([]), proof: table([]), rankedBallot: table([]), badge: table([]), userBadge: table([]), boardMember: table([], undefined, { mod: false, asked: false }), pulseVote: table([]), follow: table([]), chatMessage: table([], undefined, { removed: false }), partner: table([], undefined, { public: false, status: "new", contact: null, note: null, changedBy: null, changedAt: null }) };
  db.$transaction = async (work: any) => (typeof work === "function" ? work(db) : Promise.all(work));
  return db as Row & Record<"board" | "thread" | "post" | "reaction" | "postFlag" | "user" | "builderProject" | "boardMember" | "liveEvent" | "impactEntry" | "rankedBallot" | "pulseVote" | "follow" | "chatMessage" | "partner", ReturnType<typeof table>>;
}
