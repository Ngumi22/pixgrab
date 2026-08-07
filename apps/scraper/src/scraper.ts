import { chromium, type Page } from "playwright";
import type { ScrapedImage } from "@pixgrab/types";

// Standard desktop Chrome User-Agent to avoid Cloudflare/bot blocking
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function guessFormatFromUrl(url: string): string | null {
  const match = url.split("?")[0].match(/\.([a-zA-Z0-9]+)$/);
  return match ? match[1].toLowerCase() : null;
}

async function autoScroll(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      let scrolled = 0;
      const step = 700;
      const max = 20_000;
      const timer = setInterval(() => {
        window.scrollBy(0, step);
        scrolled += step;
        if (scrolled >= document.body.scrollHeight || scrolled >= max) {
          clearInterval(timer);
          resolve();
        }
      }, 150);
    });
  });
}

// ─── Scraper ──────────────────────────────────────────────────────────────────

export async function scrapePage(targetUrl: string): Promise<ScrapedImage[]> {
  // 1. Launch with flags required for Linux/Docker containers

  const browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--no-zygote",
      "--single-process", // Reduces memory overhead on small instances
    ],
  });

  try {
    const page = await browser.newPage({
      userAgent: UA,
      viewport: { width: 1440, height: 900 },
    });

    await page.route("**/*.{woff,woff2,ttf,otf,eot}", (r) => r.abort());

    // 2. Use "domcontentloaded" instead of "networkidle" to prevent 30s timeouts
    await page
      .goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 20_000 })
      .catch(() => {});

    await autoScroll(page).catch(() => {});
    await page.waitForTimeout(1000);

    const raw: { url: string; width: number | null; height: number | null }[] =
      await page.evaluate(() => {
        const results: {
          url: string;
          width: number | null;
          height: number | null;
        }[] = [];
        const seen = new Set<string>();

        function add(
          src: string | null | undefined,
          w: number | null,
          h: number | null,
        ) {
          if (!src) return;
          try {
            const abs = new URL(src, document.baseURI).toString();
            if (!seen.has(abs)) {
              seen.add(abs);
              results.push({ url: abs, width: w, height: h });
            }
          } catch {
            /* ignore malformed URLs */
          }
        }

        document.querySelectorAll<HTMLImageElement>("img").forEach((el) => {
          add(
            el.currentSrc || el.src,
            el.naturalWidth || null,
            el.naturalHeight || null,
          );
          add(el.dataset["src"], null, null);
          add(el.dataset["lazySrc"], null, null);
          add(el.dataset["original"], null, null);
        });

        document
          .querySelectorAll<HTMLSourceElement>("source[srcset]")
          .forEach((el) => {
            el.srcset
              .split(",")
              .map((s) => s.trim().split(" ")[0])
              .filter(Boolean)
              .forEach((src) => add(src, null, null));
          });

        document.querySelectorAll<HTMLElement>("*").forEach((el) => {
          const bg = window.getComputedStyle(el).backgroundImage;
          if (bg && bg !== "none") {
            const m = bg.match(/url\(["']?([^"')]+)["']?\)/);
            if (m?.[1]) add(m[1], null, null);
          }
        });

        return results;
      });

    return raw.map((r) => ({
      ...r,
      bytes: null,
      format: guessFormatFromUrl(r.url),
    }));
  } catch (err) {
    console.error("[scrapePage error]:", err);
    throw err;
  } finally {
    // 3. Always close browser in a finally block so instances don't leak
    await browser.close().catch(() => {});
  }
}

// ─── Metadata enrichment ──────────────────────────────────────────────────────

export async function enrichWithMetadata(
  images: ScrapedImage[],
  concurrency = 8,
): Promise<ScrapedImage[]> {
  const queue = [...images];
  const results: ScrapedImage[] = [];

  async function worker() {
    let img: ScrapedImage | undefined;
    while ((img = queue.shift())) {
      try {
        // Try HEAD first
        let res = await fetch(img.url, {
          method: "HEAD",
          headers: { "User-Agent": UA },
        });

        // If HEAD fails/blocked (405/403), fallback to a range GET request
        if (!res.ok) {
          res = await fetch(img.url, {
            method: "GET",
            headers: { "User-Agent": UA, Range: "bytes=0-0" },
          });
        }

        const bytes = res.headers.get("content-length");
        const mime = res.headers.get("content-type");
        results.push({
          ...img,
          bytes: bytes ? parseInt(bytes, 10) : img.bytes,
          format: mime?.includes("/")
            ? mime.split("/")[1].split(";")[0]
            : img.format,
        });
      } catch {
        results.push(img);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}
