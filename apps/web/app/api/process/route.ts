import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { processImages } from "@/lib/scraperClient";
import { filterAllowedUrls } from "@/lib/validators";
import { ok, err } from "@/lib/response";
import type { ProcessRequest } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const body = (await req.json()) as ProcessRequest;
  const { sourceUrl, images, format, quality, maxWidth, renamePattern, folder } = body;

  if (!images?.length) return err("No images selected.", 400);

  // The scraper service fetches every one of these URLs server-side, so
  // each one needs the same SSRF check the initial page URL gets in
  // /api/scrape — a client could otherwise submit an arbitrary internal
  // URL here instead of one that was actually found on the scraped page.
  const { allowed, blocked } = await filterAllowedUrls(images);
  if (blocked.length) {
    console.warn(`[process] blocked ${blocked.length} disallowed image URL(s).`);
  }
  if (!allowed.length) return err("None of the submitted image URLs are allowed.", 400);

  // Heavy lifting (fetch images, sharp convert, zip, upload to R2)
  // all happens in the scraper service — no native binaries on Vercel.
  let serviceResult;
  try {
    serviceResult = await processImages({
      sourceUrl,
      images: allowed,
      format,
      quality,
      maxWidth,
      renamePattern,
      folder,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Processing failed.";
    const status = message.includes("not set") ? 503 : 502;
    return err(message, status);
  }

  // Persist the collection record — pure Prisma/JS, no native deps
  const collection = await prisma.collection.create({
    data: {
      sourceUrl,
      imageCount: serviceResult.imageCount,
      format,
      zipKey: serviceResult.zipKey,
    },
  });

  return ok({
    collectionId: collection.id,
    imageCount: serviceResult.imageCount,
    downloadUrl: `/api/download/${collection.id}`,
  });
}
