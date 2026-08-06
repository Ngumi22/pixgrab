/**
 * lib/scraperClient.ts
 *
 * Single place for all HTTP calls to the scraper service.
 * Every route that needs to talk to the scraper imports from here.
 */

import type {
  ScrapedImage,
  ProcessRequest,
  ProcessServiceResponse,
  ConvertibleFormat,
} from "@pixgrab/types";

function config(): { url: string; secret: string } {
  const url = process.env.SCRAPER_SERVICE_URL;
  const secret = process.env.SCRAPER_SERVICE_SECRET;
  if (!url) throw new Error("SCRAPER_SERVICE_URL is not set.");
  if (!secret) throw new Error("SCRAPER_SERVICE_SECRET is not set.");
  return { url: url.replace(/\/$/, ""), secret };
}

function headers(secret: string): HeadersInit {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${secret}`,
  };
}

async function post<T>(path: string, body: unknown, timeoutMs = 45_000): Promise<T> {
  const { url, secret } = config();
  const res = await fetch(`${url}${path}`, {
    method: "POST",
    headers: headers(secret),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await res.json() as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Scraper service error ${res.status}`);
  return data;
}

export async function scrapeImages(targetUrl: string): Promise<ScrapedImage[]> {
  const data = await post<{ images: ScrapedImage[] }>("/scrape", { url: targetUrl });
  return data.images;
}

export async function processImages(
  body: ProcessRequest
): Promise<ProcessServiceResponse> {
  return post<ProcessServiceResponse>("/process", body, 120_000);
}

export async function convertImages(
  urls: string[],
  format: ConvertibleFormat,
  quality: number
): Promise<Response> {
  const { url, secret } = config();
  return fetch(`${url}/convert`, {
    method: "POST",
    headers: headers(secret),
    body: JSON.stringify({ urls, format, quality }),
    signal: AbortSignal.timeout(60_000),
  });
}
