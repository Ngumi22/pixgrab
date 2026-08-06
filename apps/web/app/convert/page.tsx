"use client";

import { useEffect, useRef, useState } from "react";
import Button from "@/components/Button";
import ErrorMessage from "@/components/ErrorMessage";
import FormField from "@/components/FormField";
import Select from "@/components/Select";
import type { ConvertibleFormat } from "@/lib/types";

const FORMAT_OPTIONS = [
  { value: "png",  label: "PNG"  },
  { value: "jpeg", label: "JPEG" },
  { value: "webp", label: "WebP" },
  { value: "avif", label: "AVIF" },
  { value: "tiff", label: "TIFF" },
];

function triggerDownload(blob: Blob, filename: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function ConvertPage() {
  const [files, setFiles]         = useState<File[]>([]);
  const [remoteUrl, setRemoteUrl] = useState<string | null>(null);
  const [format, setFormat]       = useState<ConvertibleFormat>("png");
  const [quality, setQuality]     = useState(90);
  const [dragOver, setDragOver]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Pre-fill from the "convert" link on each image card
  useEffect(() => {
    const prefilled = new URLSearchParams(window.location.search).get("url");
    if (prefilled) setRemoteUrl(prefilled);
  }, []);

  function addFiles(list: FileList | null) {
    if (!list) return;
    setFiles((prev) => [...prev, ...Array.from(list)]);
  }

  const totalInputs = files.length + (remoteUrl ? 1 : 0);

  async function handleConvert() {
    setError(null);
    setLoading(true);
    try {
      const form = new FormData();
      form.set("format", format);
      form.set("quality", String(quality));
      if (remoteUrl) form.set("urls", JSON.stringify([remoteUrl]));
      files.forEach((f) => form.append("files", f));

      const res = await fetch("/api/convert", { method: "POST", body: form });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "Conversion failed.");
      }

      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") ?? "";
      const name = cd.match(/filename="(.+?)"/)?.[1] ?? `converted.${format}`;
      triggerDownload(blob, name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Image format converter</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Convert between AVIF, WebP, PNG, JPEG, and TIFF. Upload files or pass a remote URL.
        </p>
      </div>

      {/* Remote URL preview */}
      {remoteUrl && (
        <div className="card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={remoteUrl} alt="" className="w-14 h-14 object-cover rounded border flex-shrink-0" />
            <p className="text-sm truncate text-neutral-700">{remoteUrl}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setRemoteUrl(null)}>Remove</Button>
        </div>
      )}

      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload images"
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition ${
          dragOver ? "border-teal-600 bg-teal-50" : "border-neutral-300 hover:border-neutral-400"
        }`}
      >
        <p className="text-sm text-neutral-600">Drag & drop images here, or click to browse</p>
        <p className="text-xs text-neutral-400 mt-1">AVIF, WebP, PNG, JPEG, TIFF supported</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
      </div>

      {/* File list */}
      {files.length > 0 && (
        <ul className="divide-y border rounded-lg bg-white overflow-hidden">
          {files.map((f, i) => (
            <li key={i} className="flex items-center justify-between px-4 py-2 text-sm">
              <span className="truncate text-neutral-700">{f.name}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                className="ml-3 flex-shrink-0"
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      {/* Options */}
      <div className="card grid sm:grid-cols-2 gap-4">
        <FormField label="Convert to">
          <Select
            value={format}
            onChange={(e) => setFormat(e.target.value as ConvertibleFormat)}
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
            className="w-full accent-teal-700"
          />
        </FormField>
      </div>

      <ErrorMessage message={error} />

      <Button onClick={handleConvert} disabled={totalInputs === 0 || loading}>
        {loading ? "Converting…" : `Convert ${totalInputs} image${totalInputs !== 1 ? "s" : ""}`}
      </Button>
    </div>
  );
}
