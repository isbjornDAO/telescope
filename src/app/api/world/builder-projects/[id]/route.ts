import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { forgetVotes } from "@/lib/project-votes-db";
import { handle, ok, parseBody } from "@/lib/world/api";
import { WorldError } from "@/lib/world/errors";
import { requireWorldUser } from "@/lib/world/session";
import { isEmoji } from "@/lib/forum/reactions";
import { streamFrom } from "@/lib/live";
import { isCountry } from "@/lib/countries";
import { BUILDER_KINDS, cardView, isBuilderColumn, isBuilderTopic, type BuilderColumn } from "@/lib/world/builder-board";
import { webAddress } from "@/lib/world/web-address";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

const updateSchema = z.object({
  title: z.string().min(2).max(120).optional(),
  summary: z.string().min(10).max(800).optional(),
  topic: z.string().refine(isBuilderTopic, "Pick a topic from the list.").optional(),
  column: z.string().refine(isBuilderColumn, "Pick a stage from the list.").optional(),
  repoUrl: webAddress.optional().nullable().or(z.literal("")),
  liveUrl: webAddress.optional().nullable().or(z.literal("")),
  kind: z.enum(BUILDER_KINDS).optional(),
  emoji: z.string().refine(isEmoji, "Pick one emoji.").optional().or(z.literal("")),
  videoUrl: z.string().trim().refine((link) => !link || !!streamFrom(link)?.embed, "Use a video link from YouTube, Twitch or Vimeo, or a post on X or LinkedIn.").optional(),
  country: z.string().refine(isCountry, "Pick a country from the list.").optional().or(z.literal("")),
});

/** Owner updates their own card. */
export const PATCH = handle(async (req: NextRequest, ctx: Ctx) => {
  const user = await requireWorldUser(req);
  const body = await parseBody(req, updateSchema);
  const existing = await prisma.builderProject.findUnique({ where: { id: ctx.params.id } });
  if (!existing) throw new WorldError("No such project.", 404);
  if (existing.ownerId !== user.id) throw new WorldError("Only the owner can edit this card.", 403);

  const project = await prisma.builderProject.update({
    where: { id: existing.id },
    data: {
      title: body.title,
      summary: body.summary,
      topic: body.topic,
      column: body.column as BuilderColumn | undefined,
      repoUrl: body.repoUrl === "" ? null : body.repoUrl === undefined ? undefined : body.repoUrl,
      liveUrl: body.liveUrl === "" ? null : body.liveUrl === undefined ? undefined : body.liveUrl,
      kind: body.kind,
      emoji: body.emoji === "" ? null : body.emoji,
      videoUrl: body.videoUrl === "" ? null : body.videoUrl,
      country: body.country === "" ? null : body.country,
    },
    include: {
      owner: { select: { handle: true, address: true } },
      crew: { select: { name: true, slug: true } },
    },
  });

  return ok(cardView(project));
});

/** Owner removes their card. */
export const DELETE = handle(async (req: NextRequest, ctx: Ctx) => {
  const user = await requireWorldUser(req);
  const existing = await prisma.builderProject.findUnique({ where: { id: ctx.params.id } });
  if (!existing) throw new WorldError("No such project.", 404);
  if (existing.ownerId !== user.id) throw new WorldError("Only the owner can remove this card.", 403);
  await prisma.impactEntry.deleteMany({ where: { projectId: existing.id } });
  await forgetVotes(existing.id);
  await prisma.builderProject.delete({ where: { id: existing.id } });
  return ok({ deleted: true });
});
