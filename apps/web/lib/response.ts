import { NextResponse } from "next/server";

export const ok = <T>(data: T, status = 200) => NextResponse.json(data, { status });
export const err = (message: string, status: number) => NextResponse.json({ error: message }, { status });
export const fileResponse = (buffer: Buffer, contentType: string, filename: string) =>
  new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
