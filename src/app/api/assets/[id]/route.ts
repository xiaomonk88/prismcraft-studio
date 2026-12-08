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
    .prepare("SELECT user_id, file_path, mime_type FROM image_assets WHERE id = ?")
    .get(id) as { user_id: string; file_path: string; mime_type: string } | undefined;

  if (!row) {
    return NextResponse.json({ error: "图片不存在" }, { status: 404 });
  }

  if (row.user_id !== auth.user.id && auth.user.role !== "ADMIN") {
    return NextResponse.json({ error: "无权访问此图片" }, { status: 403 });
  }

  const buf = readImageBuffer(row.file_path);
  if (!buf) {
    return NextResponse.json({ error: "本地图片文件已丢失" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": row.mime_type || "image/png",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
