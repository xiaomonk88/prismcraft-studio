"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Layers,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allowRegister, setAllowRegister] = useState(true);
  const [siteName, setSiteName] = useState("PrismCraft Studio");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          router.replace("/studio");
          return;
        }
        if (d.publicSettings) {
          setAllowRegister(d.publicSettings.allowRegister);
          setSiteName(d.publicSettings.siteName || "PrismCraft Studio");
        }
      })
      .catch(() => {});
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        throw new Error(data.error || "登录失败，请检查邮箱与密码");
      }
      router.push("/studio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#f3f9f8] text-slate-800">
      {/* Left Brand Showcase */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-teal-500 via-teal-600 to-sky-600 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-sky-300/20 blur-3xl" />

        <Link href="/" className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight">{siteName}</span>
        </Link>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            商业级多行业
            <br />
            AI 视觉创作平台
          </h1>
          <p className="text-sm leading-relaxed text-teal-50/90">
            专为电商视觉、自媒体运营、UI 品牌与旅游行业打造。内置所见即所得专业构图画板与参考样图风格学习，所想即所得。
          </p>
          <div className="space-y-3 pt-2 text-sm text-teal-50">
            {[
              "四大高频行业专业模板，开箱即用",
              "专业画板构图模式，自由拖拽前景/中景/远景/留白",
              "按需积分透明计费，上游失败自动全额退还",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-200" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-teal-100/80">
          © {new Date().getFullYear()} {siteName} · 多行业 AI 图像生成工坊
        </div>
      </div>

      {/* Right Login Form */}
      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-teal-700 lg:hidden"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-sky-500 text-white">
              <Layers className="h-4 w-4" />
            </div>
            {siteName}
          </Link>

          <div className="rounded-3xl border border-teal-100 bg-white p-8 shadow-xl shadow-teal-900/5 sm:p-10">
            <h2 className="text-2xl font-bold text-slate-900">欢迎回来</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              登录你的账号，立即进入 AI 图像生成工作台
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  邮箱地址
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-3 pr-4 pl-10 text-sm text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  登录密码
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="请输入密码"
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-3 pr-4 pl-10 text-sm text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-500/25 transition hover:from-teal-600 hover:to-sky-600 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>登录并进入工作台</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5 text-sm">
              <Link href="/" className="text-slate-500 hover:text-teal-700">
                ← 返回首页
              </Link>
              {allowRegister ? (
                <Link
                  href="/register"
                  className="font-semibold text-teal-600 hover:text-teal-700"
                >
                  没有账号？立即注册
                </Link>
              ) : (
                <span className="text-xs text-slate-400">当前暂未开放自主注册</span>
              )}
            </div>

            <div className="mt-5 rounded-xl border border-teal-100 bg-[#f6fbfa] p-3.5 text-xs leading-relaxed text-slate-500">
              初始管理员测试账号：<span className="font-mono font-medium text-teal-700">admin@prismcraft.local</span>
              <br />
              初始密码：<span className="font-mono font-medium text-teal-700">admin123456</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
