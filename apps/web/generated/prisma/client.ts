/**
 * generated/prisma/client.ts
 *
 * PRE-GENERATE STUB — this file is committed so `tsc --noEmit` (and editor
 * type-checking) works before `prisma generate` has ever run, e.g. right
 * after a fresh `git clone` or in CI steps that typecheck before install.
 *
 * It is overwritten with the real generated client by:
 *   - `postinstall` (`prisma generate || true`) in apps/web/package.json
 *   - `build` (`prisma generate && next build`) in apps/web/package.json
 *
 * Do not hand-edit the shape of `Collection` here without also updating
 * prisma/schema.prisma — keep the two in sync.
 */

export interface Collection {
  id: string;
  sourceUrl: string;
  imageCount: number;
  format: string;
  zipKey: string;
  createdAt: Date;
}

export interface CollectionCreateInput {
  sourceUrl: string;
  imageCount: number;
  format: string;
  zipKey: string;
}

export interface CollectionWhereUniqueInput {
  id: string;
}

export interface CollectionFindManyArgs {
  orderBy?: { createdAt?: "asc" | "desc" };
  take?: number;
}

declare class CollectionDelegate {
  create(args: { data: CollectionCreateInput }): Promise<Collection>;
  findUnique(args: { where: CollectionWhereUniqueInput }): Promise<Collection | null>;
  findMany(args?: CollectionFindManyArgs): Promise<Collection[]>;
}

export interface PrismaClientOptions {
  adapter?: unknown;
  log?: Array<"query" | "info" | "warn" | "error">;
}

export declare class PrismaClient {
  constructor(options?: PrismaClientOptions);
  collection: CollectionDelegate;
  $connect(): Promise<void>;
  $disconnect(): Promise<void>;
}
