import { NextRequest, NextResponse } from "next/server";
import type { AspectRatioId, GenerateRequestPayload } from "@/types/studio";
import { requireAdmin } from "@/lib/server/auth";
import { compileGenerationRequest } from "@/lib/server/prompt-service";
import { RATIO_ORDER } from "@/lib/model-config";

/** Admin-only: show the exact English prompt the server would send upstream. */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }
  try {
    const body = (await request.json()) as GenerateRequestPayload;
    const ratio: AspectRatioId = RATIO_ORDER.includes(body.aspectRatio) ? body.aspectRatio : "1:1";
    const result = compileGenerationRequest(body, auth.user.id, ratio);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({
      compiledPrompt: result.data.compiledPrompt,
      summaryZh: result.data.summaryZh,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "预览失败" },
      { status: 500 }
    );
  }
}
