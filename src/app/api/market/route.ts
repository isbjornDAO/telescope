import { marketView } from "@/lib/market/market";
import { fresh } from "./http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Puppets, prices and sales: everything the shop shows. */
export const GET = fresh(() => marketView());
