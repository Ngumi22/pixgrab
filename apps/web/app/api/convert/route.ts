import { NextRequest, NextResponse } from "next/server";
import { convertImages } from "@/lib/scraperClient";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { filterAllowedUrls } from "@/lib/validators";
import { err } from "@/lib/response";
import type { ConvertibleFormat } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const LIMIT = 40;
const WINDOW = 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  const { allowed } = rateLimit(`convert:${clientIp(req.headers)}`, LIMIT, WINDOW);
  if (!allowed) return err(`Rate limit: ${LIMIT} conversions per hour.`, 429);

  const form = await req.formData();
  const format = (form.get("format") as ConvertibleFormat) ?? "png";
  const quality = Number(form.get("quality") ?? 90);

  // Collect remote URLs from form (from the extract page's "convert" link).
  // These get fetched server-side by the scraper, so they need the same
  // SSRF check every other client-supplied URL forwarded to the scraper
  // gets — see lib/validators.ts.
  const remoteUrls: string[] = [];
  const rawUrls = form.get("urls");
  if (rawUrls) {
    remoteUrls.push(...(JSON.parse(rawUrls as string) as string[]));
  }

  let urls: string[] = [];
  if (remoteUrls.length) {
    const { allowed, blocked } = await filterAllowedUrls(remoteUrls);
    if (blocked.length) {
      console.warn(`[convert] blocked ${blocked.length} disallowed image URL(s).`);
    }
    urls = allowed;
  }

  // NOTE: File uploads from the convert page can't be forwarded to the scraper
  // service without re-reading them. For uploaded files we forward their
  // object URLs — but since these are local blobs, we send the file content
  // directly to the scraper as base64 via a separate endpoint if needed.
  // For now: uploaded files are handled by sending their data-URLs.
  // The scraper /convert endpoint accepts remote URLs only.
  // Files uploaded directly on the convert page are sent as data-URLs.
  // Data URLs are decoded locally by fetch() — no server-side network
  // request happens, so they don't need the SSRF check above.
  const files = form.getAll("files") as File[];
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
    urls.push(dataUrl);
  }

  if (!urls.length) return err("No images provided.", 400);

  try {
    // Scraper service handles sharp conversion and returns the file directly
    const serviceRes = await convertImages(urls, format, quality);
    if (!serviceRes.ok) {
      const data = await serviceRes.json().catch(() => ({})) as { error?: string };
      return err(data.error ?? "Conversion failed.", serviceRes.status);
    }

    // Stream the response back to the browser as-is
    const blob = await serviceRes.arrayBuffer();
    const contentType = serviceRes.headers.get("Content-Type") ?? "application/octet-stream";
    const disposition = serviceRes.headers.get("Content-Disposition") ?? `attachment; filename="converted.${format}"`;

    return new NextResponse(blob, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": disposition,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Conversion failed.";
    const status = message.includes("not set") ? 503 : 502;
    return err(message, status);
  }
}
