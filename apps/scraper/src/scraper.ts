import { chromium, type Page } from "playwright";
import type { ScrapedImage } from "@pixgrab/types";

const UA = "Mozilla/5.0 (compatible; PixGrabBot/1.0)";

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
  const browser = await chromium.launch({ headless: true });

  try {
    const page = await browser.newPage({
      userAgent: UA,
      viewport: { width: 1440, height: 900 },
    });

    await page.route("**/*.{woff,woff2,ttf,otf,eot}", (r) => r.abort());

    await page
      .goto(targetUrl, { waitUntil: "networkidle", timeout: 30_000 })
      .catch(() => {});

    await autoScroll(page);
    await page.waitForTimeout(800);

    const raw: { url: string; width: number | null; height: number | null }[] =
      await page.evaluate(() => {
        const results: { url: string; width: number | null; height: number | null }[] = [];
        const seen = new Set<string>();

        function add(src: string | null | undefined, w: number | null, h: number | null) {
          if (!src) return;
          try {
            const abs = new URL(src, document.baseURI).toString();
            if (!seen.has(abs)) {
              seen.add(abs);
              results.push({ url: abs, width: w, height: h });
            }
          } catch { /* ignore malformed URLs */ }
        }

        document.querySelectorAll<HTMLImageElement>("img").forEach((el) => {
          add(el.currentSrc || el.src, el.naturalWidth || null, el.naturalHeight || null);
          add(el.dataset["src"], null, null);
          add(el.dataset["lazySrc"], null, null);
          add(el.dataset["original"], null, null);
        });

        document.querySelectorAll<HTMLSourceElement>("source[srcset]").forEach((el) => {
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

    await browser.close();

    return raw.map((r) => ({
      ...r,
      bytes: null,
      format: guessFormatFromUrl(r.url),
    }));
  } catch (err) {
    await browser.close();
    throw err;
  }
}

// ─── Metadata enrichment ──────────────────────────────────────────────────────

export async function enrichWithMetadata(
  images: ScrapedImage[],
  concurrency = 8
): Promise<ScrapedImage[]> {
  const queue = [...images];
  const results: ScrapedImage[] = [];

  async function worker() {
    let img: ScrapedImage | undefined;
    while ((img = queue.shift())) {
      try {
        const res = await fetch(img.url, { method: "HEAD", headers: { "User-Agent": UA } });
        const bytes = res.headers.get("content-length");
        const mime = res.headers.get("content-type");
        results.push({
          ...img,
          bytes: bytes ? parseInt(bytes, 10) : img.bytes,
          format: mime?.includes("/") ? mime.split("/")[1].split(";")[0] : img.format,
        });
      } catch {
        results.push(img);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}
