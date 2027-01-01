import { NextRequest, NextResponse } from "next/server";
import { ZodError, defaultErrorMap, type ZodIssue, type ZodSchema } from "zod";
import { WorldError } from "@/lib/world/errors";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** What the page fills in by itself. Nobody can add or check these, so their names never reach a person. */
const BY_THE_PAGE = /(Id|Ids|Slug|Slugs|Hash|Ref)$|^(kind|type|target|column|emoji|action|status|to|by|lat|lng|signature|replyTo|number)$/;

/** "videoUrl" as people say it: "video link". */
function fieldName(path: (string | number)[]) {
  const last = path.filter((p) => typeof p === "string").pop();
  return typeof last === "string" ? last.replace(/sAt$/, "Time").replace(/([A-Z])/g, " $1").toLowerCase().replace(/\burl\b/, "link").trim() : "";
}

/** When nothing the person typed is at fault. */
const AGAIN = "That did not work. Try again.";

/** One sentence for one problem. A message we wrote ourselves is kept; Zod's own are for programmers. */
export function inWords(issue: ZodIssue): string {
  const ours = issue.message !== "Required" && issue.message !== defaultErrorMap(issue, { data: undefined, defaultError: "" }).message;
  const name = fieldName(issue.path);
  if (ours) return /[.?!]$/.test(issue.message) ? issue.message : `${issue.message}.`;
  if (issue.path.some((p) => typeof p === "string" && BY_THE_PAGE.test(p))) return AGAIN;
  if (!name) return "Something is missing. Check what you filled in.";
  if (issue.code === "too_small" && issue.type === "string" && Number(issue.minimum) > 1) return `The ${name} needs at least ${issue.minimum} characters.`;
  if (issue.code === "too_small" || issue.message === "Required") return `Add the ${name}.`;
  if (issue.code === "too_big" && issue.type === "string") return `Keep the ${name} under ${Number(issue.maximum) + 1} characters.`;
  return `Check the ${name}.`;
}

/** Wrap a route handler so WorldError and Zod errors become clean JSON. */
export function handle<T extends unknown[]>(
  fn: (req: NextRequest, ...args: T) => Promise<Response>
) {
  return async (req: NextRequest, ...args: T): Promise<Response> => {
    try {
      return await fn(req, ...args);
    } catch (err) {
      if (err instanceof WorldError) return fail(err.message, err.status);
      if (err instanceof ZodError) {
        return fail(Array.from(new Set(err.issues.map(inWords))).join(" "), 422);
      }
      console.error("world api error", err);
      return fail(AGAIN, 500);
    }
  };
}

export async function parseBody<T>(req: NextRequest, schema: ZodSchema<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new WorldError("Body must be JSON.", 400);
  }
  return schema.parse(json);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export const noStore = { headers: { "Cache-Control": "no-store" } } as const;

export function requireCronSecret(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  const header = req.headers.get("x-cron-secret") || "";
  if (!secret) {
    if (process.env.NODE_ENV === "production") throw new WorldError("CRON_SECRET not set.", 503);
    return;
  }
  if (auth !== `Bearer ${secret}` && header !== secret) throw new WorldError("Forbidden.", 403);
}
