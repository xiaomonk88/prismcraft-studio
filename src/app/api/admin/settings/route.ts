import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { getSystemSettings, setSystemSetting } from "@/lib/server/sqlite";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const s = getSystemSettings();
  return NextResponse.json({
    settings: {
      allowRegister: s.allow_register === "true",
      creditsPerYuan: Math.max(1, parseInt(s.credits_per_yuan || "10", 10) || 10),
      registerBonusCredits: Math.max(0, parseInt(s.register_bonus_credits || "0", 10) || 0),
      siteName: s.site_name || "PrismCraft Studio",
      rechargeNotice: s.recharge_notice || "",
      researchChannelId: s.research_channel_id || "",
      researchModelId: s.research_model_id || "",
      taskTimeoutSeconds: Math.max(30, parseInt(s.task_timeout_seconds || "300", 10) || 300),
      subjectExtraCredits: Math.max(0, parseInt(s.subject_extra_credits || "0", 10) || 0),
    },
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      allowRegister?: boolean;
      creditsPerYuan?: number;
      registerBonusCredits?: number;
      siteName?: string;
      rechargeNotice?: string;
      researchChannelId?: string;
      researchModelId?: string;
      taskTimeoutSeconds?: number;
      subjectExtraCredits?: number;
    };

    if (typeof body.allowRegister === "boolean") {
      setSystemSetting("allow_register", body.allowRegister ? "true" : "false");
    }
    if (body.creditsPerYuan !== undefined) {
      const rate = Math.max(1, Math.min(100000, Math.round(Number(body.creditsPerYuan) || 10)));
      setSystemSetting("credits_per_yuan", String(rate));
    }
    if (body.registerBonusCredits !== undefined) {
      const bonus = Math.max(0, Math.min(1000000, Math.round(Number(body.registerBonusCredits) || 0)));
      setSystemSetting("register_bonus_credits", String(bonus));
    }
    if (typeof body.siteName === "string" && body.siteName.trim()) {
      setSystemSetting("site_name", body.siteName.trim().slice(0, 60));
    }
    if (typeof body.rechargeNotice === "string") {
      setSystemSetting("recharge_notice", body.rechargeNotice.trim().slice(0, 500));
    }
    if (typeof body.researchChannelId === "string") {
      setSystemSetting("research_channel_id", body.researchChannelId.trim());
    }
    if (typeof body.researchModelId === "string") {
      setSystemSetting("research_model_id", body.researchModelId.trim().slice(0, 120));
    }

    if (body.taskTimeoutSeconds !== undefined) {
      const sec = Math.max(30, Math.min(1800, Math.round(Number(body.taskTimeoutSeconds) || 300)));
      setSystemSetting("task_timeout_seconds", String(sec));
    }
    if (body.subjectExtraCredits !== undefined) {
      const extra = Math.max(0, Math.min(100000, Math.round(Number(body.subjectExtraCredits) || 0)));
      setSystemSetting("subject_extra_credits", String(extra));
    }

    const s = getSystemSettings();
    return NextResponse.json({
      settings: {
        allowRegister: s.allow_register === "true",
        creditsPerYuan: Math.max(1, parseInt(s.credits_per_yuan || "10", 10) || 10),
        registerBonusCredits: Math.max(0, parseInt(s.register_bonus_credits || "0", 10) || 0),
        siteName: s.site_name || "PrismCraft Studio",
        rechargeNotice: s.recharge_notice || "",
        researchChannelId: s.research_channel_id || "",
        researchModelId: s.research_model_id || "",
        taskTimeoutSeconds: Math.max(30, parseInt(s.task_timeout_seconds || "300", 10) || 300),
        subjectExtraCredits: Math.max(0, parseInt(s.subject_extra_credits || "0", 10) || 0),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "保存系统设置失败" },
      { status: 500 }
    );
  }
}
