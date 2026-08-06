import { ZipArchive } from "archiver";
import { PassThrough } from "node:stream";

export interface ZipEntry {
  name: string;
  buffer: Buffer;
}

export async function buildZipBuffer(entries: ZipEntry[]): Promise<Buffer> {
  const pass = new PassThrough();
  const chunks: Buffer[] = [];
  pass.on("data", (chunk: Buffer) => chunks.push(chunk));
  const ended = new Promise<void>((resolve) => pass.on("end", resolve));
  const archive = new ZipArchive({ zlib: { level: 6 } });
  archive.pipe(pass);
  entries.forEach(({ name, buffer }) => archive.append(buffer, { name }));
  await archive.finalize();
  await ended;
  return Buffer.concat(chunks);
}
