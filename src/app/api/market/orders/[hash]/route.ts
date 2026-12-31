import type { NextRequest } from "next/server";
import { openOrder } from "@/lib/market/market";
import { fresh } from "../../http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** One signed order, to pay it or to take it down. */
export const GET = fresh(async (_req: NextRequest, { params }: { params: { hash: string } }) => ({ order: await openOrder(params.hash) }));
