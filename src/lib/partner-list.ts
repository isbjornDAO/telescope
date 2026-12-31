import type { Partner, User } from "@prisma/client";
import { z } from "zod";
import { isLiveSite } from "./live-site";
import { ANSWERS, EVERY_TEAM, OURS, standAfter, type Answer, type PartnerRow } from "./partners";
import { prisma } from "./prisma";

/** Organisations that agreed and are switched on, and our own. When the list does not load, nobody else is. */
export async function agreedTeams(): Promise<string[]> {
  try {
    const rows = await prisma.partner.findMany({ where: { public: true }, select: { team: true } });
    return [...OURS, ...rows.map((r) => r.team)];
  } catch (error) {
    console.error("The list of public organisations did not load, so only our own shows.", error);
    return OURS;
  }
}

/** The organisations to show on this site. */
export const publicTeams = async () => (isLiveSite() ? agreedTeams() : EVERY_TEAM);

/** What an admin may change. */
export const Change = z.object({
  team: z.string().refine((id) => EVERY_TEAM.includes(id), "That organisation is not here.").refine((id) => !OURS.includes(id), "Isbjorn's own page is always public."),
  public: z.boolean().optional(),
  status: z.enum(Object.keys(ANSWERS) as [Answer, ...Answer[]]).optional(),
  contact: z.string().trim().max(200, "Keep the contact under 200 characters.").optional(),
  note: z.string().trim().max(2000, "Keep the note under 2,000 characters.").optional(),
});

const answerOf = (status?: string): Answer => (status && status in ANSWERS ? (status as Answer) : "new");

const view = (team: string, row?: Partner): PartnerRow => {
  const ours = OURS.includes(team);
  return {
    team,
    ours,
    public: ours || (row?.public ?? false),
    status: ours ? "yes" : answerOf(row?.status),
    contact: row?.contact ?? "",
    note: row?.note ?? "",
    changedBy: row?.changedBy ?? null,
    changedAt: row?.changedAt?.toISOString() ?? null,
  };
};

/** Every organisation there is, asked or not. */
export async function partnerRows(): Promise<PartnerRow[]> {
  const rows = new Map((await prisma.partner.findMany()).map((r) => [r.team, r]));
  return EVERY_TEAM.map((team) => view(team, rows.get(team)));
}

export async function changePartner(admin: Pick<User, "address" | "handle">, { team, contact, note, ...change }: z.infer<typeof Change>): Promise<PartnerRow> {
  const had = view(team, (await prisma.partner.findUnique({ where: { team } })) ?? undefined);
  const { public: on, status } = standAfter(had, change);
  const moved = on !== had.public || status !== had.status;
  const data = {
    public: on,
    status,
    ...(contact !== undefined && { contact: contact || null }),
    ...(note !== undefined && { note: note || null }),
    ...(moved && { changedBy: admin.handle ?? admin.address, changedAt: new Date() }),
  };
  return view(team, await prisma.partner.upsert({ where: { team }, create: { team, ...data }, update: data }));
}
