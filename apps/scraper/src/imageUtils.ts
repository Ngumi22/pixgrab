import sharp from "sharp";
import type { OutputFormat } from "@pixgrab/types";

export interface ProcessOptions {
  format: OutputFormat;
  quality: number;
  maxWidth?: number;
}

export async function processImage(
  input: Buffer,
  { format, quality, maxWidth }: ProcessOptions
): Promise<{ buffer: Buffer; ext: string }> {
  if (format === "original") return { buffer: input, ext: "" };

  let pipeline = sharp(input, { failOn: "none" });
  if (maxWidth) pipeline = pipeline.resize({ width: maxWidth, withoutEnlargement: true });

  switch (format) {
    case "jpeg": pipeline = pipeline.jpeg({ quality, mozjpeg: true }); break;
    case "png":  pipeline = pipeline.png({ quality });                 break;
    case "webp": pipeline = pipeline.webp({ quality });                break;
    case "avif": pipeline = pipeline.avif({ quality });                break;
    case "tiff": pipeline = pipeline.tiff({ quality });                break;
  }

  return { buffer: await pipeline.toBuffer(), ext: format };
}

export function buildFilename(
  pattern: string,
  vars: { name: string; index: number; ext: string }
): string {
  return pattern
    .replaceAll("{name}", vars.name)
    .replaceAll("{index}", String(vars.index).padStart(3, "0"))
    .replaceAll("{ext}", vars.ext)
    .replaceAll("{date}", new Date().toISOString().slice(0, 10));
}

export function guessExtFromUrl(url: string): string {
  const match = url.split("?")[0].match(/\.([a-zA-Z0-9]+)$/);
  return match ? match[1].toLowerCase() : "jpg";
}
