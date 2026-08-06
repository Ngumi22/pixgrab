"use client";

import { useMemo, useState } from "react";
import Button from "@/components/Button";
import ErrorMessage from "@/components/ErrorMessage";
import FormField from "@/components/FormField";
import Select from "@/components/Select";
import type {
  ScrapedImage,
  OutputFormat,
  ScrapeResponse,
  ProcessResponse,
} from "@/lib/types";

// ─── Constants ────────────────────────────────────────────────────────────────

const FORMAT_OPTIONS = [
  { value: "original", label: "Keep original" },
  { value: "jpeg",     label: "JPEG"          },
  { value: "png",      label: "PNG"           },
  { value: "webp",     label: "WebP"          },
  { value: "avif",     label: "AVIF"          },
  { value: "tiff",     label: "TIFF"          },
];

const DEFAULT_PATTERN = "{name}-{index}.{ext}";
const DEFAULT_FOLDER  = "images";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtBytes(n: number | null): string {
  if (!n) return "?";
  if (n < 1_024)       return `${n}B`;
  if (n < 1_048_576)   return `${(n / 1_024).toFixed(0)}KB`;
  return `${(n / 1_048_576).toFixed(1)}MB`;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data as { error: string }).error ?? "Request failed.");
  return data as T;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function HomePage() {
  // Scan
  const [url, setUrl]             = useState("");
  const [images, setImages]       = useState<ScrapedImage[]>([]);
  const [scanning, setScanning]   = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Selection + filters
  const [selected, setSelected]     = useState<Set<string>>(new Set());
  const [hideSmall, setHideSmall]   = useState(true);
  const [fmtFilter, setFmtFilter]   = useState<Set<string>>(new Set());

  // Options
  const [format, setFormat]   = useState<OutputFormat>("webp");
  const [quality, setQuality] = useState(82);
  const [maxWidth, setMaxWidth] = useState("");
  const [pattern, setPattern] = useState(DEFAULT_PATTERN);
  const [folder, setFolder]   = useState(DEFAULT_FOLDER);

  // Process
  const [processing, setProcessing]     = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl]   = useState<string | null>(null);
  const [imageCount, setImageCount]     = useState(0);

  // ── Derived ───────────────────────────────────────────────────────────────

  const detectedFormats = useMemo(() => {
    const s = new Set<string>();
    images.forEach((img) => img.format && s.add(img.format));
    return [...s].sort();
  }, [images]);

  const visible = useMemo(() => {
    return images.filter((img) => {
      if (hideSmall && img.width !== null && img.height !== null) {
        if (img.width < 100 || img.height < 100) return false;
      }
      if (fmtFilter.size > 0 && img.format && !fmtFilter.has(img.format)) return false;
      return true;
    });
  }, [images, hideSmall, fmtFilter]);

  const allVisibleSelected =
    visible.length > 0 && visible.every((img) => selected.has(img.url));

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function handleScan() {
    setScanError(null);
    setProcessError(null);
    setDownloadUrl(null);
    setImages([]);
    setSelected(new Set());
    setFmtFilter(new Set());
    setScanning(true);
    try {
      const data = await postJson<ScrapeResponse>("/api/scrape", { url });
      setImages(data.images);
      setSelected(new Set(data.images.map((i) => i.url)));
    } catch (e) {
      setScanError(e instanceof Error ? e.message : "Unknown error.");
    } finally {
      setScanning(false);
    }
  }

  function toggleImage(imgUrl: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(imgUrl) ? next.delete(imgUrl) : next.add(imgUrl);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visible.forEach((img) => next.delete(img.url));
      } else {
        visible.forEach((img) => next.add(img.url));
      }
      return next;
    });
  }

  function toggleFmtFilter(fmt: string) {
    setFmtFilter((prev) => {
      const next = new Set(prev);
      next.has(fmt) ? next.delete(fmt) : next.add(fmt);
      return next;
    });
  }

  async function handleProcess() {
    setProcessError(null);
    setDownloadUrl(null);
    setProcessing(true);
    try {
      const data = await postJson<ProcessResponse>("/api/process", {
        sourceUrl: url,
        images: [...selected],
        format,
        quality,
        maxWidth: maxWidth ? Number(maxWidth) : undefined,
        renamePattern: pattern || DEFAULT_PATTERN,
        folder: folder || DEFAULT_FOLDER,
      });
      setDownloadUrl(data.downloadUrl);
      setImageCount(data.imageCount);
    } catch (e) {
      setProcessError(e instanceof Error ? e.message : "Unknown error.");
    } finally {
      setProcessing(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-8">

      {/* URL input */}
      <section className="space-y-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Extract images from any website
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Renders in a real browser — catches lazy-loaded and JS-driven images too.
          </p>
        </div>

        <div className="flex gap-2">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !scanning && url && handleScan()}
            placeholder="https://example.com"
            aria-label="Website URL"
          />
          <Button onClick={handleScan} disabled={!url || scanning}>
            {scanning ? "Scanning…" : "Scan Page"}
          </Button>
        </div>

        <ErrorMessage message={scanError} />
      </section>

      {/* Results */}
      {images.length > 0 && (
        <section className="space-y-4">

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="section-title">
              {visible.length} of {images.length} images
              {selected.size > 0 && (
                <span className="ml-2 badge bg-teal-100 text-teal-800">
                  {selected.size} selected
                </span>
              )}
            </p>
            <div className="flex items-center gap-4 text-sm">
              <label className="flex items-center gap-1.5 cursor-pointer select-none text-neutral-600">
                <input
                  type="checkbox"
                  checked={hideSmall}
                  onChange={(e) => setHideSmall(e.target.checked)}
                  className="rounded"
                />
                Hide icons &lt;100px
              </label>
              <Button variant="ghost" size="sm" onClick={toggleAllVisible}>
                {allVisibleSelected ? "Deselect all" : "Select all"}
              </Button>
            </div>
          </div>

          {/* Format filter chips */}
          {detectedFormats.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {detectedFormats.map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => toggleFmtFilter(fmt)}
                  className={`badge border transition ${
                    fmtFilter.has(fmt)
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-white text-neutral-600 border-neutral-300 hover:border-teal-600"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          )}

          {/* Image grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[28rem] overflow-y-auto pr-1">
            {visible.map((img) => {
              const isSelected = selected.has(img.url);
              return (
                <div
                  key={img.url}
                  onClick={() => toggleImage(img.url)}
                  className={`relative rounded-lg overflow-hidden border-2 cursor-pointer transition ${
                    isSelected ? "border-teal-600" : "border-transparent"
                  }`}
                >
                  {/* Checkbox */}
                  <div className={`absolute top-1.5 left-1.5 z-10 w-4 h-4 rounded border flex items-center justify-center ${
                    isSelected ? "bg-teal-600 border-teal-600" : "bg-white/80 border-neutral-400"
                  }`}>
                    {isSelected && (
                      <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 12 12">
                        <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </div>

                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt=""
                    className="w-full h-28 object-cover bg-neutral-100"
                    loading="lazy"
                  />

                  {/* Metadata */}
                  <div className="flex items-center justify-between px-2 py-1 bg-white text-[10px] text-neutral-500 border-t">
                    <span>
                      {img.width && img.height ? `${img.width}×${img.height}` : "—"} · {fmtBytes(img.bytes)}
                    </span>
                    <a
                      href={`/convert?url=${encodeURIComponent(img.url)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-teal-600 hover:underline"
                    >
                      convert
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Options */}
          <div className="card space-y-4">
            <p className="section-title">Download options</p>

            <div className="grid sm:grid-cols-2 gap-4">
              <FormField label="Output format">
                <Select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as OutputFormat)}
                  options={FORMAT_OPTIONS}
                />
              </FormField>

              <FormField label={`Quality — ${quality}`}>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  disabled={format === "original"}
                  className="w-full accent-teal-700"
                />
              </FormField>

              <FormField label="Max width (px)" hint="Leave blank to keep original size.">
                <input
                  type="number"
                  value={maxWidth}
                  onChange={(e) => setMaxWidth(e.target.value)}
                  placeholder="e.g. 1920"
                  min={1}
                />
              </FormField>

              <FormField label="Rename pattern" hint="Tokens: {name} {index} {ext} {date}">
                <input
                  type="text"
                  value={pattern}
                  onChange={(e) => setPattern(e.target.value)}
                  placeholder={DEFAULT_PATTERN}
                />
              </FormField>

              <FormField label="Folder inside ZIP">
                <input
                  type="text"
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  placeholder={DEFAULT_FOLDER}
                />
              </FormField>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <Button
                onClick={handleProcess}
                disabled={selected.size === 0 || processing}
              >
                {processing
                  ? "Building ZIP…"
                  : `Download ${selected.size} image${selected.size !== 1 ? "s" : ""} as ZIP`}
              </Button>
              <ErrorMessage message={processError} />
            </div>
          </div>

          {/* Download result */}
          {downloadUrl && (
            <div className="card flex items-center justify-between gap-4 bg-teal-50 border-teal-200">
              <p className="text-sm font-medium text-teal-800">
                ✓ {imageCount} image{imageCount !== 1 ? "s" : ""} ready
              </p>
              <a
                href={downloadUrl}
                className="rounded font-medium transition bg-teal-700 text-white hover:bg-teal-800 px-4 py-2 text-sm"
              >
                Download ZIP
              </a>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
