"use client";

import { useEffect, useState } from "react";
import type { Collection, CollectionsResponse } from "@/lib/types";

function CollectionCard({ c }: { c: Collection }) {
  const domain = (() => {
    try { return new URL(c.sourceUrl).hostname; } catch { return c.sourceUrl; }
  })();

  return (
    <div className="card flex flex-col gap-3 hover:border-teal-200 transition">
      <div className="min-w-0">
        <p className="text-sm font-medium truncate text-neutral-800" title={c.sourceUrl}>
          {domain}
        </p>
        <p className="text-xs text-neutral-400 truncate" title={c.sourceUrl}>
          {c.sourceUrl}
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <span className="badge bg-neutral-100 text-neutral-600">{c.imageCount} images</span>
        <span className="badge bg-teal-50 text-teal-700 uppercase">{c.format}</span>
        <span className="badge bg-neutral-100 text-neutral-500">
          {new Date(c.createdAt).toLocaleDateString()}
        </span>
      </div>

      <a
        href={`/api/download/${c.id}`}
        className="mt-auto self-start text-xs font-medium text-teal-700 hover:text-teal-900 underline underline-offset-2"
      >
        Download ZIP →
      </a>
    </div>
  );
}

export default function DashboardPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/collections")
      .then((r) => r.json())
      .then((data: CollectionsResponse) => setCollections(data.collections))
      .catch(() => setError("Could not load collections."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-neutral-500 mt-1">Your past image extraction sessions.</p>
      </div>

      {loading && (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card h-32 animate-pulse bg-neutral-100" />
          ))}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {!loading && !error && collections.length === 0 && (
        <div className="card text-center py-12">
          <p className="text-neutral-500 text-sm">No collections yet.</p>
          <a href="/" className="mt-2 inline-block text-sm text-teal-700 hover:underline">
            Run your first extraction →
          </a>
        </div>
      )}

      {collections.length > 0 && (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
          {collections.map((c) => <CollectionCard key={c.id} c={c} />)}
        </div>
      )}
    </div>
  );
}
