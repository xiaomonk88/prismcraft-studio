"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CopyrightYear } from "@/components/CopyrightYear";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Gift,
  Layers,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allowRegister, setAllowRegister] = useState<boolean | null>(null);
  const [bonusCredits, setBonusCredits] = useState(0);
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
          setBonusCredits(d.publicSettings.registerBonusCredits || 0);
          setSiteName(d.publicSettings.siteName || "PrismCraft Studio");
        } else {
          setAllowRegister(true);
        }
      })
      .catch(() => setAllowRegister(true));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        throw new Error(data.error || "注册失败");
      }
      router.push("/studio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "注册失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#f3f9f8] text-slate-800">
      {/* Left Brand Panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-sky-500 via-teal-500 to-emerald-600 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <Link href="/" className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight">{siteName}</span>
        </Link>

        <div className="relative z-10 max-w-md space-y-5">
          <h1 className="text-4xl font-bold leading-tight">
            几秒钟开启你的
            <br />
            AI 商业设计工作流
          </h1>
          <p className="text-sm leading-relaxed text-teal-50/90">
            无需繁琐的提示词工程，直接选择电商、自媒体、UI 品牌或旅游场景，或打开专业画板自由框选构图，立即生成商业级高清图像。
          </p>
        </div>

        <div className="relative z-10 text-xs text-teal-100/80">
          © <CopyrightYear /> {siteName}
        </div>
      </div>

      {/* Right Form */}
      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="rounded-3xl border border-teal-100 bg-white p-8 shadow-xl shadow-teal-900/5 sm:p-10">
            <h2 className="text-2xl font-bold text-slate-900">创建新账号</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              注册完成后自动登录并跳转至生图工作台
            </p>

            {allowRegister === false ? (
              <div className="mt-6 space-y-5">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  管理员当前已关闭新用户自主注册。如需开通账号，请联系站点管理员协助创建。
                </div>
                <Link
                  href="/login"
                  className="flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 py-3 text-sm font-semibold text-white"
                >
                  前往账号登录
                </Link>
              </div>
            ) : (
              <>
                {bonusCredits > 0 && (
                  <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-800">
                    <Gift className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      新用户注册即赠送{" "}
                      <strong className="font-mono text-emerald-700">{bonusCredits} 积分</strong>{" "}
                      免费体验！
                    </span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      用户昵称
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={24}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="请输入昵称"
                        className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-3 pr-4 pl-10 text-sm text-slate-800 outline-none focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                      />
                    </div>
                  </div>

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
                        className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-3 pr-4 pl-10 text-sm text-slate-800 outline-none focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      设置密码
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="至少 6 位密码"
                        className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-3 pr-4 pl-10 text-sm text-slate-800 outline-none focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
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
                        <span>注册并进入工作台</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5 text-sm">
                  <Link href="/" className="text-slate-500 hover:text-teal-700">
                    ← 返回首页
                  </Link>
                  <Link
                    href="/login"
                    className="font-semibold text-teal-600 hover:text-teal-700"
                  >
                    已有账号？直接登录
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
