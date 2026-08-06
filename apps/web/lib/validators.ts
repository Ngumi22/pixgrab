/**
 * lib/validators.ts
 *
 * Blocks requests aimed at internal/private infrastructure (SSRF).
 *
 * This is used everywhere a URL supplied by a client ends up being fetched
 * server-side — either directly (this app doesn't fetch remote content
 * itself) or indirectly, by being forwarded to the scraper service, which
 * *does* call `fetch()` on it (see apps/scraper/src/index.ts `/scrape`,
 * `/process`, `/convert`). Every one of those call sites must validate
 * every URL it forwards — see lib/scraperClient.ts callers in app/api/*.
 *
 * Two layers of defense:
 *  1. Structural checks — protocol, literal hostname/IP blocklist. Cheap,
 *     synchronous, catches the obvious cases (http://localhost/, etc).
 *  2. DNS-resolution check — resolves the hostname and inspects the actual
 *     IP(s) it points to. Needed because a public-looking hostname can
 *     resolve to a private/link-local address (DNS rebinding), and because
 *     "172." as a bare string prefix incorrectly blocks all of 172.0.0.0/8
 *     while missing that only 172.16.0.0/12 is actually private.
 */

import { isIP, isIPv4 } from "node:net";
import { lookup } from "node:dns/promises";

const BLOCKED_HOSTNAMES = new Set(["localhost", "localhost.localdomain"]);

// ─── IPv4 ─────────────────────────────────────────────────────────────────────

// [network, prefix length]. Covers RFC 1918 private space, loopback,
// link-local (incl. the 169.254.169.254 cloud-metadata address), CGNAT,
// documentation/test ranges, multicast, and reserved space.
const PRIVATE_V4_RANGES: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let out = 0;
  for (const part of parts) {
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    out = (out << 8) + n;
  }
  return out >>> 0;
}

function isPrivateIpv4(ip: string): boolean {
  const target = ipv4ToInt(ip);
  if (target === null) return true; // malformed — fail closed
  return PRIVATE_V4_RANGES.some(([base, bits]) => {
    const baseInt = ipv4ToInt(base);
    if (baseInt === null) return false;
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return (target & mask) === (baseInt & mask);
  });
}

// ─── IPv6 ─────────────────────────────────────────────────────────────────────

function firstHextet(ip: string): number | null {
  const group = ip.split(":").find((g) => g.length > 0);
  if (!group) return 0; // "::" (all zeros)
  const val = parseInt(group, 16);
  return Number.isNaN(val) ? null : val;
}

function isPrivateIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;

  // IPv4-mapped (::ffff:a.b.c.d) — check the embedded v4 address.
  const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIpv4(mapped[1]!);

  const h = firstHextet(lower);
  if (h === null) return true; // malformed — fail closed
  if (h >= 0xfe80 && h <= 0xfebf) return true; // fe80::/10 link-local
  if (h >= 0xfc00 && h <= 0xfdff) return true; // fc00::/7 unique local
  if (h >= 0xff00 && h <= 0xffff) return true; // ff00::/8 multicast
  return false;
}

function isPrivateIp(ip: string, family: 4 | 6): boolean {
  return family === 4 ? isPrivateIpv4(ip) : isPrivateIpv6(ip);
}

// ─── Resolution ───────────────────────────────────────────────────────────────

async function hostnameResolvesToPrivateAddress(hostname: string): Promise<boolean> {
  const bare = hostname.replace(/^\[|\]$/g, ""); // strip [::1]-style brackets

  if (isIP(bare)) {
    return isPrivateIp(bare, isIPv4(bare) ? 4 : 6);
  }

  try {
    const records = await lookup(bare, { all: true, verbatim: true });
    if (records.length === 0) return true; // fail closed
    return records.some((r) => isPrivateIp(r.address, r.family === 4 ? 4 : 6));
  } catch {
    // Couldn't resolve — treat as blocked rather than letting an
    // unreachable/ambiguous host through.
    return true;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export type UrlValidationResult =
  | { ok: true; url: URL }
  | { ok: false; message: string };

function checkStructural(raw: unknown): UrlValidationResult {
  if (!raw || typeof raw !== "string") {
    return { ok: false, message: "A URL is required." };
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, message: "That doesn't look like a valid URL." };
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { ok: false, message: "Only http and https URLs are supported." };
  }
  if (BLOCKED_HOSTNAMES.has(parsed.hostname.toLowerCase())) {
    return { ok: false, message: "That host is not allowed." };
  }
  return { ok: true, url: parsed };
}

/**
 * Validates that `raw` is an http(s) URL pointing at a public host.
 * Resolves DNS to catch hosts that resolve to a private/internal address.
 */
export async function validatePublicUrl(raw: unknown): Promise<UrlValidationResult> {
  const structural = checkStructural(raw);
  if (!structural.ok) return structural;

  const blocked = await hostnameResolvesToPrivateAddress(structural.url.hostname);
  if (blocked) return { ok: false, message: "That host is not allowed." };

  return structural;
}

/**
 * Validates many URLs at once, e.g. the image URLs a client submits to
 * /api/process or /api/convert. Dedupes DNS lookups by hostname since a
 * batch of image URLs is almost always all on the same host(s).
 */
export async function filterAllowedUrls(
  urls: string[]
): Promise<{ allowed: string[]; blocked: string[] }> {
  const hostVerdictCache = new Map<string, boolean>(); // hostname -> blocked?
  const allowed: string[] = [];
  const blocked: string[] = [];

  for (const raw of urls) {
    const structural = checkStructural(raw);
    if (!structural.ok) {
      blocked.push(raw);
      continue;
    }

    const hostname = structural.url.hostname.toLowerCase();
    let isBlocked = hostVerdictCache.get(hostname);
    if (isBlocked === undefined) {
      isBlocked = await hostnameResolvesToPrivateAddress(hostname);
      hostVerdictCache.set(hostname, isBlocked);
    }

    if (isBlocked) blocked.push(raw);
    else allowed.push(raw);
  }

  return { allowed, blocked };
}
