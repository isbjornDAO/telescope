import { Prisma, type BuilderProject, type ShopCollection } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { examplesAllowed, orExamples } from "@/lib/forum/examples";
import { slugify } from "@/lib/world/api";
import { topicOf } from "@/lib/world/builder-board";
import { WorldError } from "@/lib/world/errors";
import { getWorldSession, isPlatformAdmin, type CookieSource } from "@/lib/world/session";
import { cardOf, slugsFor, type Collection, type CollectionCard, type Maker, type Piece, type Standing } from ".";
import { EXAMPLES } from "./examples";

/** Collections in the database. Others see one once an admin has said yes. Before that, only its maker and admins do. */

interface Viewer { id: string; address: string; discordId?: string | null }

/** Who is looking, or null. Looking never makes an account. */
async function viewerOf(req: CookieSource): Promise<Viewer | null> {
  const session = getWorldSession(req);
  return session && prisma.user.findFirst({ where: { address: { equals: session.address, mode: "insensitive" } }, select: { id: true, address: true, discordId: true } });
}

export interface NewCollection { projectId: string; name: string; line: string; cover: string; pieces: Piece[] }

/** How many of one person's collections can wait at a time. */
const WAITING = 3;

const makerOf = (project?: BuilderProject): Maker =>
  project ? { name: project.title, href: `/projects?project=${project.id}`, topic: topicOf(project), emoji: project.emoji } : { name: "A project that has left", topic: "other" };

async function viewsOf(rows: ShopCollection[], viewer: Viewer | null): Promise<Collection[]> {
  const projects = rows.length ? await prisma.builderProject.findMany({ where: { id: { in: rows.map((r) => r.projectId) } } }) : [];
  const checks = !!viewer && isPlatformAdmin(viewer);
  return rows.map(({ id, slug, name, line, cover, items, status, projectId, ownerId }) => {
    const all = { slug, name, line, cover, pieces: items as unknown as Piece[], status: status as Standing, by: makerOf(projects.find((p) => p.id === projectId)), yours: ownerId === viewer?.id, checks };
    return { ...all, ...cardOf(all), ...(checks && { seen: id }) };
  });
}

/** Everything this person may see: what still waits on top, then what of theirs got a no, then the newest. Examples stand in while there is nothing real to show them, and never beside it. */
export const collectionsFor = (req: CookieSource): Promise<CollectionCard[]> =>
  orExamples(
    async () => {
      const viewer = await viewerOf(req);
      const newest = { orderBy: { createdAt: "desc" as const }, take: 60 };
      const waiting = viewer ? await prisma.shopCollection.findMany({ where: { status: "waiting", ...(!isPlatformAdmin(viewer) && { ownerId: viewer.id }) }, ...newest }) : [];
      // A no is only its maker's to see, so they can find it again and delete it.
      const refused = viewer ? await prisma.shopCollection.findMany({ where: { status: "refused", ownerId: viewer.id }, ...newest }) : [];
      const shown = await prisma.shopCollection.findMany({ where: { status: "shown" }, ...newest });
      const real = (await viewsOf([...waiting, ...refused, ...shown], viewer)).map(cardOf);
      return real.length || !examplesAllowed() ? real : EXAMPLES.map(cardOf);
    },
    () => EXAMPLES.map(cardOf)
  );

/** One of them with all its pictures, or null when it is not there for this person. */
export async function collectionAt(slug: string, req: CookieSource): Promise<Collection | null> {
  // A real one comes first. An example only stands in where this person has nothing real at that address.
  const example = examplesAllowed() ? EXAMPLES.find((c) => c.slug === slug) : undefined;
  try {
    const viewer = await viewerOf(req);
    const row = await prisma.shopCollection.findUnique({ where: { slug } });
    const mayLook = row && (row.status === "shown" || (viewer && (row.ownerId === viewer.id || isPlatformAdmin(viewer))));
    if (mayLook) return (await viewsOf([row], viewer))[0];
  } catch (error) {
    // A preview without a database still has its examples.
    if (!example) throw error;
  }
  return example ?? null;
}

/** Saved as it was sent, and out of everybody's sight until an admin has looked. */
export async function makeCollection(owner: Viewer, { projectId, name, line, cover, pieces }: NewCollection): Promise<{ slug: string }> {
  const project = await prisma.builderProject.findFirst({ where: { id: projectId, ownerId: owner.id }, select: { id: true } });
  if (!project) throw new WorldError("Pick one of your own projects.", 403);
  const waiting = await prisma.shopCollection.count({ where: { ownerId: owner.id, status: "waiting" } });
  if (waiting >= WAITING) throw new WorldError(`${WAITING} of yours are waiting already. We look at those first.`, 429);
  for (const slug of slugsFor(slugify(name))) {
    try {
      await prisma.shopCollection.create({ data: { slug, projectId, ownerId: owner.id, name, line, cover, items: pieces as unknown as Prisma.InputJsonValue } });
      return { slug };
    } catch (error) {
      // Somebody has that address already. Try the next one.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    }
  }
  throw new WorldError("That name is taken. Try another one.", 409);
}

const gone = () => new WorldError("That collection is not here.", 404);

/** An admin has looked at it: at the one they saw, not at whatever has that address by now. */
export async function checkCollection(slug: string, seen: string, status: Exclude<Standing, "waiting">) {
  const { count } = await prisma.shopCollection.updateMany({ where: { slug, id: seen }, data: { status, checkedAt: new Date() } });
  if (!count) throw new WorldError("That collection has changed.", 409);
}

/** Gone for good. For its maker and admins. */
export async function dropCollection(slug: string, viewer: Viewer) {
  const { count } = await prisma.shopCollection.deleteMany({ where: { slug, ...(!isPlatformAdmin(viewer) && { ownerId: viewer.id }) } });
  if (!count) throw gone();
}
