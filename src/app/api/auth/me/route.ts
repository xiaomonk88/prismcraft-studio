import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { getSystemSettings } from "@/lib/server/sqlite";

export async function GET() {
  const [user, settings] = await Promise.all([
    getCurrentUser(),
    Promise.resolve(getSystemSettings()),
  ]);

  return NextResponse.json({
    user,
    publicSettings: {
      allowRegister: settings.allow_register === "true",
      creditsPerYuan: Math.max(1, parseInt(settings.credits_per_yuan || "10", 10) || 10),
      registerBonusCredits: Math.max(
        0,
        parseInt(settings.register_bonus_credits || "0", 10) || 0
      ),
      siteName: settings.site_name || "PrismCraft Studio",
      rechargeNotice: settings.recharge_notice || "",
      subjectExtraCredits: Math.max(0, parseInt(settings.subject_extra_credits || "0", 10) || 0),
    },
  });
}
