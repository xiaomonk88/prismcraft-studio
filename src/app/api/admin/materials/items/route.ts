import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { generateId, getDb } from "@/lib/server/sqlite";
import { deleteImageFile, parseImageDataUrl, saveImageBuffer } from "@/lib/server/storage";

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      collectionId?: string;
      images?: Array<{ dataUrl: string; label?: string }>;
    };

    if (!body.collectionId || !Array.isArray(body.images) || body.images.length === 0) {
      return NextResponse.json({ error: "缺少素材集 ID 或图片数据" }, { status: 400 });
    }

    const db = getDb();
    const exists = db
      .prepare("SELECT id FROM material_collections WHERE id = ?")
      .get(body.collectionId);
    if (!exists) {
      return NextResponse.json({ error: "目标素材集不存在" }, { status: 404 });
    }

    const inserted: Array<{ id: string; url: string }> = [];
    const now = Date.now();
    const stmt = db.prepare(
      `INSERT INTO material_items (id, collection_id, file_path, mime_type, label, is_primary, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`
    );

    const rejected: string[] = [];
    body.images.slice(0, 20).forEach((img, idx) => {
      const parsed = parseImageDataUrl(img.dataUrl, 10 * 1024 * 1024);
      if (!parsed.ok) {
        rejected.push(`第 ${idx + 1} 张：${parsed.error}`);
        return;
      }
      const { buffer, mimeType } = parsed;
      const itemId = generateId("mit");
      const filePath = saveImageBuffer(itemId, buffer, mimeType, "materials");
      stmt.run(itemId, body.collectionId!, filePath, mimeType, img.label?.trim() || "", now + idx);
      inserted.push({ id: itemId, url: `/api/materials/image/${itemId}` });
    });

    return NextResponse.json({ ok: true, count: inserted.length, items: inserted, rejected });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "上传素材失败" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const body = (await request.json()) as { id?: string; isPrimary?: boolean };
  if (!body.id) {
    return NextResponse.json({ error: "缺少素材 ID" }, { status: 400 });
  }

  const db = getDb();
  db.prepare("UPDATE material_items SET is_primary = ? WHERE id = ?").run(
    body.isPrimary ? 1 : 0,
    body.id
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "缺少素材 ID" }, { status: 400 });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT file_path FROM material_items WHERE id = ?")
    .get(id) as { file_path: string } | undefined;

  if (row) {
    db.prepare("DELETE FROM material_items WHERE id = ?").run(id);
    deleteImageFile(row.file_path);
  }

  return NextResponse.json({ ok: true });
}
