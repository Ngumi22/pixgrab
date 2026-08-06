/**
 * lib/storage.ts (web app)
 *
 * Only generates download URLs for R2 objects — no uploads, no deletes.
 * All writes happen in apps/scraper where native binaries work fine.
 * The only AWS SDK usage here is presigned URL generation, which is pure JS.
 */

import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function createClient(): S3Client {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY;
  const secretAccessKey = process.env.R2_SECRET_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("R2 credentials not configured.");
  }
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

function bucket(): string {
  const name = process.env.R2_BUCKET;
  if (!name) throw new Error("R2_BUCKET env var is not set.");
  return name;
}

let _client: S3Client | null = null;
function client(): S3Client {
  if (!_client) _client = createClient();
  return _client;
}

/**
 * Returns a URL the browser can use to download a ZIP directly from R2.
 * If R2_PUBLIC_URL is set, returns a permanent direct link (no expiry).
 * Otherwise returns a 1-hour presigned URL.
 * Either way the file streams R2 → browser, never through this server.
 */
export async function getDownloadUrl(key: string): Promise<string> {
  const publicBase = process.env.R2_PUBLIC_URL;
  if (publicBase) return `${publicBase.replace(/\/$/, "")}/${key}`;
  const command = new GetObjectCommand({ Bucket: bucket(), Key: key });
  return getSignedUrl(client(), command, { expiresIn: 3600 });
}
