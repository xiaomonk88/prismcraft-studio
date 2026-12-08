"use client";

import React, { useState } from "react";
import { AlertCircle, Layers, Loader2, Lock, Mail, User, X } from "lucide-react";

export interface ClientUser {
  id: string;
  username: string;
  email: string;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "BANNED";
  credits: number;
  totalRecharged: number;
  totalConsumed: number;
  createdAt: number;
}

export interface PublicSettings {
  allowRegister: boolean;
  creditsPerYuan: number;
  registerBonusCredits: number;
  siteName: string;
  rechargeNotice: string;
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  publicSettings: PublicSettings;
  onAuthSuccess: (user: ClientUser) => void;
}

export function AuthModal({
  open,
  onClose,
  publicSettings,
  onAuthSuccess,
}: AuthModalProps) {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = tab === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        tab === "login" ? { email, password } : { username, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        throw new Error(data.error || (tab === "login" ? "登录失败" : "注册失败"));
      }
      onAuthSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-sky-500 shadow-md shadow-teal-500/20">
              <Layers className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                {publicSettings.siteName}
              </h2>
              <p className="text-xs text-slate-500">登录账号同步云端画廊与积分余额</p>
            </div>
          </div>

          {/* Tab Switch */}
          <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-teal-100 bg-[#f3f9f8] p-1">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                tab === "login"
                  ? "bg-white text-teal-800 shadow-xs"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              账号登录
            </button>
            <button
              type="button"
              disabled={!publicSettings.allowRegister}
              onClick={() => {
                setTab("register");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                tab === "register"
                  ? "bg-white text-teal-800 shadow-xs"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {publicSettings.allowRegister ? "注册新账号" : "已关闭注册"}
            </button>
          </div>

          {tab === "register" && publicSettings.registerBonusCredits > 0 && (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-700">
              新用户注册即赠送{" "}
              <span className="font-bold">{publicSettings.registerBonusCredits} 积分</span>{" "}
              体验额度！
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {tab === "register" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">用户昵称</label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="给自己起个名字"
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-2.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">邮箱地址</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-2.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">密码</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="至少 6 位密码"
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-2.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-500/20 transition hover:from-teal-600 hover:to-sky-600 disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {tab === "login" ? "立即登录" : "注册并登录"}
            </button>
          </form>

          {tab === "login" && (
            <div className="mt-4 rounded-xl border border-teal-100 bg-[#f6fbfa] p-3 text-[11px] leading-relaxed text-slate-500">
              初始管理员默认账号：<span className="font-mono text-teal-700">admin@prismcraft.local</span>
              <br />
              初始密码：<span className="font-mono text-teal-700">admin123456</span>（登录后可在后台修改）
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
