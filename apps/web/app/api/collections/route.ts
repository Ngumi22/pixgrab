import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/response";

export const runtime = "nodejs";

export async function GET() {
  const collections = await prisma.collection.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return ok({ collections });
}
