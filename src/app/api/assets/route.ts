import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/sqlite";
import { deleteImageFile } from "@/lib/server/storage";
import { ASSET_COLUMNS, mapAssetRow, type AssetRow } from "@/lib/server/assets";

export async function GET() {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ${ASSET_COLUMNS}
       FROM image_assets
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 200`
    )
    .all(auth.user.id) as unknown as AssetRow[];

  const isAdmin = auth.user.role === "ADMIN";
  return NextResponse.json({ records: rows.map((r) => mapAssetRow(r, isAdmin)) });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const body = (await request.json()) as { id?: string; favorite?: boolean };
  if (!body.id) {
    return NextResponse.json({ error: "缺少作品 ID" }, { status: 400 });
  }

  const db = getDb();
  db.prepare("UPDATE image_assets SET favorite = ? WHERE id = ? AND user_id = ?").run(
    body.favorite ? 1 : 0,
    body.id,
    auth.user.id
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "缺少作品 ID" }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT file_path FROM image_assets WHERE id = ? AND user_id = ?")
    .get(id, auth.user.id) as { file_path: string } | undefined;

  if (existing) {
    db.prepare("DELETE FROM image_assets WHERE id = ? AND user_id = ?").run(id, auth.user.id);
    deleteImageFile(existing.file_path);
  }

  return NextResponse.json({ ok: true });
}
