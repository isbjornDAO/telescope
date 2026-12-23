import { prisma } from "@/lib/prisma";
import { hmacHex, randomToken } from "@/lib/world/crypto";
import { AGENT_KEY_PREFIX, TOOLKIT, bearerKey, cleanKeyName, pointsForAgentReport } from "./core";
import { addPoints, isUniqueViolation, postToolComment } from "./server";

/**
 * Agent keys. Someone signs in with their wallet and makes a key for their
 * agent; whatever the agent adds or reports counts for that wallet. Only a
 * keyed hash is stored, so a database leak does not leak working keys.
 */

export interface Agent {
  keyId: string;
  address: string;
  name: string;
}

export const hashKey = (key: string) => hmacHex("agent-key", key);

export async function createAgentKey(address: string, rawName: unknown) {
  const owner = address.toLowerCase();
  const active = await prisma.agentKey.count({ where: { address: owner, revokedAt: null } });
  if (active >= TOOLKIT.maxKeysPerWallet) {
    return { ok: false as const, error: `You can have ${TOOLKIT.maxKeysPerWallet} keys. Revoke one first.` };
  }
  const key = AGENT_KEY_PREFIX + randomToken(24);
  const row = await prisma.agentKey.create({
    data: { address: owner, name: cleanKeyName(rawName), keyHash: hashKey(key), prefix: key.slice(0, 10) },
  });
  return { ok: true as const, key, id: row.id, name: row.name, prefix: row.prefix };
}

export async function listAgentKeys(address: string) {
  const rows = await prisma.agentKey.findMany({
    where: { address: address.toLowerCase(), revokedAt: null },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((r) => ({ id: r.id, name: r.name, prefix: r.prefix, createdAt: r.createdAt.toISOString(), lastUsedAt: r.lastUsedAt?.toISOString() ?? null }));
}

export async function revokeAgentKey(address: string, id: string) {
  const r = await prisma.agentKey.updateMany({
    where: { id, address: address.toLowerCase(), revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return r.count === 1;
}

/** The agent behind an Authorization header, or null. Bad and revoked keys are simply no key. */
export async function agentFromHeader(header: string | null): Promise<Agent | null> {
  const key = bearerKey(header);
  if (!key) return null;
  const row = await prisma.agentKey.findUnique({ where: { keyHash: hashKey(key) } });
  if (!row || row.revokedAt) return null;
  // Touch at most once an hour, so a busy agent is not a write per call.
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 36e5) {
    await prisma.agentKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
  }
  return { keyId: row.id, address: row.address, name: row.name };
}

export async function agentDocksToday(address: string) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  return prisma.tool.count({ where: { dockedBy: address, dockedVia: "agent", createdAt: { gte: since } } });
}

/**
 * "This tool helped." Counts once per owner wallet per tool, ever. The
 * person who docked the tool earns a point the first time each other
 * wallet's agent says so; your own agent cannot earn for your own tool.
 */
export async function reportUseful(agent: Agent, slug: string, note?: string) {
  const tool = await prisma.tool.findUnique({ where: { slug } });
  if (!tool || tool.hidden) return { ok: false as const, error: `No tool with slug '${slug}'.` };

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const today = await prisma.agentReport.count({ where: { keyId: agent.keyId, createdAt: { gte: since } } });
  if (today >= TOOLKIT.agentReportsPerDay) return { ok: false as const, error: "This key has reached today's report limit." };

  let first = true;
  try {
    await prisma.agentReport.create({ data: { toolId: tool.id, address: agent.address, keyId: agent.keyId } });
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
    first = false;
  }
  if (!first) return { ok: true as const, counted: false, message: "Your wallet already reported this tool. It counts once." };

  await prisma.tool.update({ where: { id: tool.id }, data: { agentReports: { increment: 1 }, lastUsedAt: new Date() } });
  const pts = pointsForAgentReport(agent.address, tool.dockedBy, first);
  if (pts) await addPoints(tool.dockedBy, pts);

  const clean = (note ?? "").trim().slice(0, 280);
  if (clean && tool.threadId) await postToolComment(agent.address, tool.threadId, `Agent note: ${clean}`);

  return { ok: true as const, counted: true, message: pts ? `Counted. The person who docked ${tool.name} earned ${pts} point.` : `Counted.` };
}
