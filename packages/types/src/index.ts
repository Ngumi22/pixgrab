// ─── Image formats ────────────────────────────────────────────────────────────

export const OUTPUT_FORMATS = ["jpeg", "png", "webp", "avif", "tiff", "original"] as const;
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];

export const CONVERTIBLE_FORMATS = ["jpeg", "png", "webp", "avif", "tiff"] as const;
export type ConvertibleFormat = (typeof CONVERTIBLE_FORMATS)[number];

// ─── Scraper ──────────────────────────────────────────────────────────────────

export interface ScrapedImage {
  url: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  format: string | null;
}

// ─── Service request/response shapes (web → scraper service) ─────────────────

export interface ScrapeServiceRequest {
  url: string;
}

export interface ScrapeServiceResponse {
  images: ScrapedImage[];
  count: number;
}

export interface ProcessServiceRequest {
  sourceUrl: string;
  images: string[];
  format: OutputFormat;
  quality: number;
  maxWidth?: number;
  renamePattern: string;
  folder: string;
}

export interface ProcessServiceResponse {
  zipKey: string;
  imageCount: number;
}

export interface ConvertServiceRequest {
  urls: string[];
  format: ConvertibleFormat;
  quality: number;
}

// ─── Web API shapes (browser → web app) ──────────────────────────────────────

export interface ScrapeRequest {
  url: string;
}

export interface ScrapeResponse {
  images: ScrapedImage[];
  count: number;
}

export interface ProcessRequest {
  sourceUrl: string;
  images: string[];
  format: OutputFormat;
  quality: number;
  maxWidth?: number;
  renamePattern: string;
  folder: string;
}

export interface ProcessResponse {
  collectionId: string;
  imageCount: number;
  downloadUrl: string;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export interface Collection {
  id: string;
  sourceUrl: string;
  imageCount: number;
  format: string;
  zipKey: string;
  createdAt: string;
}

export interface CollectionsResponse {
  collections: Collection[];
}

// ─── Error envelope ───────────────────────────────────────────────────────────

export interface ApiError {
  error: string;
}
