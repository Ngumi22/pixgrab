import { NextRequest } from "next/server";
import { scrapeImages } from "@/lib/scraperClient";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { validatePublicUrl } from "@/lib/validators";
import { ok, err } from "@/lib/response";
import type { ScrapeRequest } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const LIMIT = 20;
const WINDOW = 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  const { allowed } = rateLimit(`scrape:${clientIp(req.headers)}`, LIMIT, WINDOW);
  if (!allowed) return err(`Rate limit: ${LIMIT} scans per hour.`, 429);

  const body = (await req.json()) as ScrapeRequest;
  const validation = await validatePublicUrl(body.url);
  if (!validation.ok) return err(validation.message, 400);

  try {
    const images = await scrapeImages(validation.url.toString());
    return ok({ images, count: images.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error.";
    const status = message.includes("not set") ? 503 : 502;
    return err(message, status);
  }
}
