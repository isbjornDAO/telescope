import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle, ok, parseBody } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";
import { pace } from "@/lib/world/pace";
import { requireWorldUser } from "@/lib/world/session";
import { isEmoji } from "@/lib/forum/reactions";
import { startThread } from "@/lib/forum/write";
import { streamFrom } from "@/lib/live";
import { isCountry } from "@/lib/countries";
import { boardOf, BUILDER_KINDS, cardView, isBuilderColumn, isBuilderTopic, type BuilderColumn, type BuilderTopic } from "@/lib/world/builder-board";
import { webAddress } from "@/lib/world/web-address";

export const dynamic = "force-dynamic";

/** Public kanban of what people are building. */
export const GET = handle(async (_req: NextRequest) => {
  const projects = await prisma.builderProject.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      owner: { select: { handle: true, address: true } },
      crew: { select: { name: true, slug: true } },
    },
  });
  return ok({ projects: projects.map(cardView) });
});

const createSchema = z.object({
  title: z.string().min(2).max(120),
  summary: z.string().min(10).max(800),
  topic: z.string().refine(isBuilderTopic, "Pick a topic from the list."),
  column: z.string().refine(isBuilderColumn, "Pick a stage from the list.").optional(),
  repoUrl: webAddress.optional().or(z.literal("")),
  liveUrl: webAddress.optional().or(z.literal("")),
  researchEntryId: z.string().optional(),
  tournamentEntryId: z.string().optional(),
  kind: z.enum(BUILDER_KINDS).optional(),
  emoji: z.string().refine(isEmoji, "Pick one emoji.").optional().or(z.literal("")),
  videoUrl: z.string().trim().refine((link) => !link || !!streamFrom(link)?.embed, "Use a video link from YouTube, Twitch or Vimeo, or a post on X or LinkedIn.").optional(),
  country: z.string().refine(isCountry, "Pick a country from the list.").optional().or(z.literal("")),
  /** Also say it in Community, under their own name. */
  tell: z.boolean().default(false),
  crewSlug: z.string().optional(),
});

/** Pin a card to the board. Wallet session required; no other onboarding. */
export const POST = handle(async (req: NextRequest) => {
  const user = await requireWorldUser(req);
  const body = await parseBody(req, createSchema);

  let crewId: string | undefined;
  if (body.crewSlug) {
    const crew = await prisma.crew.findUnique({ where: { slug: body.crewSlug } });
    if (!crew) throw new WorldError("No such crew.", 404);
    crewId = crew.id;
  }

  await pace(user, "works");
  const { threadId } = body.tell
    ? await startThread(user, boardOf(body.topic as BuilderTopic), {
        subject: body.title,
        comment: [body.summary, body.videoUrl || body.liveUrl || body.repoUrl].filter(Boolean).join("\n\n"),
        anonymous: false,
        kind: "build",
        audience: { kind: "everyone" },
      })
    : { threadId: null };

  const project = await prisma.builderProject.create({
    data: {
      ownerId: user.id,
      title: body.title,
      summary: body.summary,
      topic: body.topic,
      column: (body.column as BuilderColumn | undefined) ?? "EXPLORING",
      repoUrl: body.repoUrl || null,
      liveUrl: body.liveUrl || null,
      kind: body.kind,
      emoji: body.emoji || null,
      videoUrl: body.videoUrl || null,
      country: body.country || null,
      threadId,
      researchEntryId: body.researchEntryId,
      tournamentEntryId: body.tournamentEntryId,
      crewId,
    },
    include: {
      owner: { select: { handle: true, address: true } },
      crew: { select: { name: true, slug: true } },
    },
  });

  return ok(cardView(project), { status: 201 });
});
