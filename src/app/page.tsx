import React from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowRight,
  Compass,
  Grid3X3,
  Layers,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Wand2,
} from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth";
import { getDb, getSystemSettings } from "@/lib/server/sqlite";

// Categories, settings and login state are read per request (never baked in at build time)
export const instant = false;

export default async function HomePage() {
  await connection();
  const [user, settings] = await Promise.all([
    getCurrentUser(),
    Promise.resolve(getSystemSettings()),
  ]);

  const db = getDb();
  const enabledCategories = db
    .prepare(
      `SELECT id, name, description, icon
       FROM industry_categories
       WHERE enabled = 1 AND deleted_at IS NULL AND id != 'freeform'
       ORDER BY sort_order ASC, created_at ASC
       LIMIT 8`
    )
    .all() as Array<{ id: string; name: string; description: string; icon: string }>;

  const siteName = settings.site_name || "PrismCraft Studio";
  const allowRegister = settings.allow_register === "true";
  const creditsPerYuan = Math.max(1, parseInt(settings.credits_per_yuan || "10", 10) || 10);
  const bonusCredits = Math.max(0, parseInt(settings.register_bonus_credits || "0", 10) || 0);

  return (
    <div className="min-h-screen bg-[#f3f9f8] text-slate-800">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-teal-100/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-sky-500 shadow-md shadow-teal-500/20">
              <Layers className="h-5 w-5 text-white" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              {siteName}
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#industries" className="transition hover:text-teal-700">
              行业场景
            </a>
            <a href="#features" className="transition hover:text-teal-700">
              专业画板
            </a>
            <a href="#pricing" className="transition hover:text-teal-700">
              透明计费
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                {user.role === "ADMIN" && (
                  <Link
                    href="/admin"
                    className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-700 transition hover:bg-sky-100"
                  >
                    管理后台
                  </Link>
                )}
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-teal-500/20 transition hover:from-teal-600 hover:to-sky-600"
                >
                  进入工作台
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-teal-50 hover:text-teal-700"
                >
                  登录
                </Link>
                {allowRegister && (
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-teal-500/20 transition hover:from-teal-600 hover:to-sky-600"
                  >
                    免费注册
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-6 pt-20 pb-24 lg:pt-28 lg:pb-32">
        <div className="pointer-events-none absolute top-0 left-1/2 -z-0 h-[460px] w-[860px] -translate-x-1/2 rounded-full bg-gradient-to-r from-teal-200/40 via-sky-200/40 to-emerald-200/30 blur-3xl" />

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/90 px-4 py-1.5 text-xs font-semibold text-teal-700 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-teal-500" />
            多行业 AI 商业图像生成工坊 · 支持普通模板与专业画板构图
          </div>

          <h1 className="mt-7 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            所见即所得的
            <span className="bg-gradient-to-r from-teal-600 to-sky-500 bg-clip-text text-transparent">
              {" "}
              多行业 AI 视觉生产力
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            告别盲抽式提示词。内置电商、自媒体、UI 品牌、旅游四大专业赛道模板，支持**参考样图风格学习**与**所见即所得构图画板**，一键批量产出商业级高清图像。
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              href={user ? "/studio" : allowRegister ? "/register" : "/login"}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-teal-500 to-sky-500 px-8 py-4 text-base font-semibold text-white shadow-xl shadow-teal-500/25 transition hover:from-teal-600 hover:to-sky-600"
            >
              <Wand2 className="h-5 w-5" />
              {user
                ? "立即进入生图工作台"
                : allowRegister
                  ? bonusCredits > 0
                    ? `免费注册领取 ${bonusCredits} 积分`
                    : "免费注册开始创作"
                  : "登录账号开始创作"}
            </Link>
            {!user && (
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-2xl border border-teal-200 bg-white px-7 py-4 text-base font-semibold text-slate-700 shadow-xs transition hover:border-teal-300 hover:bg-teal-50/50"
              >
                已有账号，直接登录
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Four Industry Verticals */}
      <section id="industries" className="mx-auto max-w-7xl px-6 py-16">
        <div className="mb-12 text-center">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            四大垂直行业深度定制
          </h2>
          <p className="mt-2.5 text-sm text-slate-500">
            每个行业均配备结构化场景表单、商业光影词库与标准留白规范
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {enabledCategories.map((cat, idx) => {
            const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
              "shopping-bag": ShoppingBag,
              "trending-up": TrendingUp,
              palette: Palette,
              compass: Compass,
              sparkles: Sparkles,
            };
            const accents = [
              "bg-teal-50 text-teal-600",
              "bg-sky-50 text-sky-600",
              "bg-cyan-50 text-cyan-600",
              "bg-emerald-50 text-emerald-600",
            ];
            const Icon = iconMap[cat.icon] || Sparkles;
            const accent = accents[idx % accents.length];
            return (
              <div
                key={cat.id}
                className="rounded-3xl border border-teal-100 bg-white p-7 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ${accent}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-800">{cat.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {cat.description || "专业行业视觉场景模板与素材库"}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pro Features Highlight */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-3xl border border-teal-100 bg-white p-8 shadow-xs">
            <Grid3X3 className="h-8 w-8 text-teal-500" />
            <h3 className="mt-4 text-lg font-bold text-slate-900">专业模式：画板构图</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              在三分法九宫格画板内自由拖拽与缩放「前景 / 中景 / 远景 / 文案留白区」，先定画面布局再精准出图。
            </p>
          </div>
          <div className="rounded-3xl border border-teal-100 bg-white p-8 shadow-xs">
            <Sparkles className="h-8 w-8 text-sky-500" />
            <h3 className="mt-4 text-lg font-bold text-slate-900">参考样图风格学习</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              上传 1~3 张标杆样图，AI 自动提炼色调、光影、构图基因并支持固化为个人模板，稳定输出同款高级质感。
            </p>
          </div>
          <div id="pricing" className="rounded-3xl border border-teal-100 bg-white p-8 shadow-xs">
            <ShieldCheck className="h-8 w-8 text-emerald-500" />
            <h3 className="mt-4 text-lg font-bold text-slate-900">透明积分 · 失败自动退</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              充值比例 ¥1 = {creditsPerYuan} 积分，按所选模型与画质实时报价；上游生图失败自动全额退还积分，账单全程可查。
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-10 border-t border-teal-100 bg-white/80 py-8 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {siteName} · 多行业 AI 图像生成工作台
      </footer>
    </div>
  );
}
