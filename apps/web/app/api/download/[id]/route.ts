import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getDownloadUrl } from "@/lib/storage";
import { err } from "@/lib/response";

export const runtime = "nodejs";

// Next.js 15+: params is a Promise
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const collection = await prisma.collection.findUnique({ where: { id } });
  if (!collection) return err("Collection not found.", 404);

  // getDownloadUrl is pure JS (presigned URL generation) — no native deps
  const url = await getDownloadUrl(collection.zipKey);
  return NextResponse.redirect(url, { status: 302 });
}
