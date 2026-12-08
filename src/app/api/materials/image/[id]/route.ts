import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/sqlite";
import { readImageBuffer } from "@/lib/server/storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { id } = await context.params;
  const db = getDb();
  const row = db
    .prepare("SELECT file_path, mime_type FROM material_items WHERE id = ?")
    .get(id) as { file_path: string; mime_type: string } | undefined;

  if (!row) {
    return NextResponse.json({ error: "素材不存在" }, { status: 404 });
  }

  const buf = readImageBuffer(row.file_path);
  if (!buf) {
    return NextResponse.json({ error: "本地素材文件已丢失" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": row.mime_type || "image/jpeg",
      "Cache-Control": "private, max-age=86400",
    },
  });
}
