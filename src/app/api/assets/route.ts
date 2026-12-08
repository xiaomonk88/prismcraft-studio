import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/sqlite";
import { deleteImageFile } from "@/lib/server/storage";

export async function GET() {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, task_id, raw_prompt, compiled_prompt, revised_prompt, negative_prompt,
              industry, preset_id, preset_name, aspect_ratio, resolved_size, quality, style_id,
              model_id, field_values_json, mode, layout_regions_json, favorite, created_at
       FROM image_assets
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 120`
    )
    .all(auth.user.id) as Array<{
    id: string;
    task_id: string;
    raw_prompt: string;
    compiled_prompt: string;
    revised_prompt: string | null;
    negative_prompt: string | null;
    industry: string;
    preset_id: string;
    preset_name: string;
    aspect_ratio: string;
    resolved_size: string;
    quality: string;
    style_id: string;
    model_id: string;
    field_values_json: string;
    mode: string;
    layout_regions_json: string | null;
    favorite: number;
    created_at: number;
  }>;

  return NextResponse.json({
    records: rows.map((r) => {
      let fieldValues: Record<string, string> = {};
      let layoutRegions = undefined;
      try {
        fieldValues = JSON.parse(r.field_values_json || "{}");
      } catch {
        // ignore
      }
      if (r.layout_regions_json) {
        try {
          layoutRegions = JSON.parse(r.layout_regions_json);
        } catch {
          // ignore
        }
      }

      return {
        id: r.id,
        batchId: r.task_id,
        dataUrl: `/api/assets/${r.id}`,
        revisedPrompt: r.revised_prompt || undefined,
        compiledPrompt: r.compiled_prompt,
        rawPrompt: r.raw_prompt,
        negativePrompt: r.negative_prompt || undefined,
        industry: r.industry,
        presetId: r.preset_id,
        presetName: r.preset_name,
        aspectRatio: r.aspect_ratio,
        resolvedSize: r.resolved_size,
        quality: r.quality,
        styleId: r.style_id,
        model: r.model_id,
        profileName: "云端服务",
        fieldValues,
        mode: r.mode || "standard",
        layoutRegions,
        favorite: r.favorite === 1,
        createdAt: r.created_at,
      };
    }),
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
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
    return NextResponse.json({ error: auth.error }, { status: auth.status });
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
