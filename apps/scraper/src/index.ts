import path from "node:path";
import express from "express";
import { nanoid } from "nanoid";
import { scrapePage, enrichWithMetadata } from "./scraper.js";
import { processImage, buildFilename, guessExtFromUrl } from "./imageUtils.js";
import { buildZipBuffer } from "./zip.js";
import { uploadZip } from "./storage.js";
import type {
  ProcessServiceRequest,
  ConvertServiceRequest,
} from "@pixgrab/types";

const app = express();
app.use(express.json({ limit: "50mb" }));

const PORT = Number(process.env.PORT ?? 3001);
const SECRET = process.env.SCRAPER_SERVICE_SECRET;

const UA = "Mozilla/5.0 (compatible; PixGrabBot/1.0)";

// ─── Auth middleware

function requireSecret(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  if (!SECRET) {
    res
      .status(500)
      .json({ error: "SCRAPER_SERVICE_SECRET is not configured." });
    return;
  }
  if (req.headers.authorization !== `Bearer ${SECRET}`) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }
  next();
}

// ─── Routes ───────────────────────────────────────────────────────────────────

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// POST /scrape — render a URL, return image list
app.post("/scrape", requireSecret, async (req, res) => {
  const { url } = req.body as { url?: string };
  if (!url || typeof url !== "string") {
    res.status(400).json({ error: "url is required." });
    return;
  }
  try {
    const images = await scrapePage(url);
    const enriched = await enrichWithMetadata(images);
    res.json({ images: enriched, count: enriched.length });
  } catch (err) {
    console.error("[scraper] /scrape failed:", err);
    res.status(502).json({
      error:
        "Could not render that page. It may block headless browsers or load too slowly.",
    });
  }
});

// POST /process — fetch images, convert, zip, upload to R2, return zipKey
app.post("/process", requireSecret, async (req, res) => {
  const body = req.body as ProcessServiceRequest;
  const {
    sourceUrl,
    images,
    format,
    quality,
    maxWidth,
    renamePattern,
    folder,
  } = body;

  if (!images?.length) {
    res.status(400).json({ error: "No images provided." });
    return;
  }

  try {
    const entries: { name: string; buffer: Buffer }[] = [];
    let index = 0;

    for (const imgUrl of images) {
      index++;
      try {
        const response = await fetch(imgUrl, { headers: { "User-Agent": UA } });
        if (!response.ok) continue;
        const input = Buffer.from(await response.arrayBuffer());
        const { buffer, ext } = await processImage(input, {
          format,
          quality,
          maxWidth,
        });
        const finalExt = ext || guessExtFromUrl(imgUrl);
        const filename = buildFilename(
          renamePattern || "{name}-{index}.{ext}",
          {
            name: "image",
            index,
            ext: finalExt,
          },
        );
        const entryName = folder ? path.posix.join(folder, filename) : filename;
        entries.push({ name: entryName, buffer });
      } catch {
        continue;
      }
    }

    if (!entries.length) {
      res
        .status(422)
        .json({ error: "None of the selected images could be processed." });
      return;
    }

    const zipKey = `collection-${nanoid(10)}.zip`;
    const zipBuffer = await buildZipBuffer(entries);
    await uploadZip(zipKey, zipBuffer);

    res.json({ zipKey, imageCount: entries.length });
  } catch (err) {
    console.error("[scraper] /process failed:", err);
    res.status(500).json({ error: "Processing failed." });
  }
});

// POST /convert — convert remote image URLs, return zip as binary
app.post("/convert", requireSecret, async (req, res) => {
  const body = req.body as ConvertServiceRequest;
  const { urls, format, quality } = body;

  if (!urls?.length) {
    res.status(400).json({ error: "No URLs provided." });
    return;
  }

  try {
    const entries: { name: string; buffer: Buffer }[] = [];

    for (const u of urls) {
      try {
        const response = await fetch(u, { headers: { "User-Agent": UA } });
        if (!response.ok) continue;
        const input = Buffer.from(await response.arrayBuffer());
        const { buffer, ext } = await processImage(input, { format, quality });
        const base = decodeURIComponent(
          u.split("/").pop()?.split("?")[0] ?? "image",
        ).replace(/\.[^.]+$/, "");
        entries.push({ name: `${base}.${ext || format}`, buffer });
      } catch {
        continue;
      }
    }

    if (!entries.length) {
      res
        .status(422)
        .json({ error: "Conversion failed for all provided images." });
      return;
    }

    if (entries.length === 1) {
      const { name, buffer } = entries[0]!;
      res.setHeader("Content-Type", `image/${format}`);
      res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
      res.send(buffer);
      return;
    }

    const zip = await buildZipBuffer(entries);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="converted-images.zip"`,
    );
    res.send(zip);
  } catch (err) {
    console.error("[scraper] /convert failed:", err);
    res.status(500).json({ error: "Conversion failed." });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`[scraper] listening on port ${PORT}`);
});
