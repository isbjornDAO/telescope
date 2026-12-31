import { ordersOf, takeOrders } from "@/lib/market/market";
import { fresh, sent } from "../http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Everything a wallet signed that is not over, for its owner to take down. */
export const GET = fresh(async (req) => ({ orders: await ordersOf(req.nextUrl.searchParams.get("of")) }));

/** Signed prices come in here. Nobody signs in: the signature under each order says who it is from. */
export const POST = fresh(async (req) => ({ prices: await takeOrders(await sent(req, 400_000)) }));
