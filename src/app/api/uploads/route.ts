import { NextRequest, NextResponse } from "next/server";
import type { UserUpload } from "@/types/studio";
import { requireUser } from "@/lib/server/auth";
import { generateId, getDb } from "@/lib/server/sqlite";
import { deleteImageFile, parseImageDataUrl, saveImageBuffer } from "@/lib/server/storage";

const MAX_UPLOADS_PER_USER = 100;
const MAX_BYTES = 10 * 1024 * 1024;

function monthFolder() {
  const d = new Date();
  return `user-uploads/${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** The user's own uploaded images (product / person photos), newest first. */
export async function GET() {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  const rows = getDb()
    .prepare("SELECT id, label, created_at FROM user_uploads WHERE user_id = ? ORDER BY created_at DESC")
    .all(auth.user.id) as Array<{ id: string; label: string; created_at: number }>;
  const uploads: UserUpload[] = rows.map((r) => ({
    id: r.id,
    url: `/api/uploads/${r.id}`,
    label: r.label,
    createdAt: r.created_at,
  }));
  return NextResponse.json({ uploads });
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  try {
    const body = (await request.json()) as { dataUrl?: string; label?: string };
    const parsed = parseImageDataUrl(String(body.dataUrl || ""), MAX_BYTES);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const db = getDb();
    const cnt = (
      db.prepare("SELECT COUNT(*) as cnt FROM user_uploads WHERE user_id = ?").get(auth.user.id) as { cnt: number }
    ).cnt;
    if (cnt >= MAX_UPLOADS_PER_USER) {
      return NextResponse.json(
        { error: `「我的素材」最多保存 ${MAX_UPLOADS_PER_USER} 张图片，请先删除不用的图片` },
        { status: 400 }
      );
    }

    const id = generateId("upl");
    const filePath = saveImageBuffer(id, parsed.buffer, parsed.mimeType, monthFolder());
    const label = String(body.label || "").trim().slice(0, 60);
    const now = Date.now();
    db.prepare(
      `INSERT INTO user_uploads (id, user_id, file_path, mime_type, byte_size, label, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, auth.user.id, filePath, parsed.mimeType, parsed.buffer.length, label, now);

    const upload: UserUpload = { id, url: `/api/uploads/${id}`, label, createdAt: now };
    return NextResponse.json({ upload });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "上传失败" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  const id = request.nextUrl.searchParams.get("id") || "";
  const db = getDb();
  const row = db
    .prepare("SELECT file_path FROM user_uploads WHERE id = ? AND user_id = ?")
    .get(id, auth.user.id) as { file_path: string } | undefined;
  if (row) {
    db.prepare("DELETE FROM user_uploads WHERE id = ? AND user_id = ?").run(id, auth.user.id);
    deleteImageFile(row.file_path);
  }
  return NextResponse.json({ ok: true });
}
