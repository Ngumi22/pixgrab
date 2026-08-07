-- CreateTable
CREATE TABLE "Collection" (
    "id" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "imageCount" INTEGER NOT NULL,
    "format" TEXT NOT NULL,
    "zipKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Collection_createdAt_idx" ON "Collection"("createdAt");
