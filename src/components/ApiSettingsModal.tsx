"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  AlertCircle,
} from "lucide-react";
import type { ApiProfile } from "@/types/studio";
import { COMMON_IMAGE_MODELS } from "@/lib/styles";
import { maskApiKey } from "@/lib/storage";

interface ApiSettingsModalProps {
  open: boolean;
  onClose: () => void;
  profiles: ApiProfile[];
  activeProfileId: string | null;
  onSaveProfiles: (profiles: ApiProfile[], nextActiveId: string | null) => void;
}

const EMPTY_FORM = {
  id: "",
  name: "我的中转站",
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  imageModel: "gpt-image-1",
  chatModel: "gpt-4o-mini",
};

export function ApiSettingsModal({
  open,
  onClose,
  profiles,
  activeProfileId,
  onSaveProfiles,
}: ApiSettingsModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    discoveredModels?: string[];
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setTestResult(null);
    setShowKey(false);
    const current = profiles.find((p) => p.id === activeProfileId) || profiles[0];
    if (current) {
      setEditingId(current.id);
      setForm({
        id: current.id,
        name: current.name,
        baseUrl: current.baseUrl,
        apiKey: current.apiKey,
        imageModel: current.imageModel,
        chatModel: current.chatModel,
      });
    } else {
      setEditingId(null);
      setForm({ ...EMPTY_FORM });
    }
  }, [open, profiles, activeProfileId]);

  if (!open) return null;

  const handleSelectProfile = (p: ApiProfile) => {
    setEditingId(p.id);
    setForm({
      id: p.id,
      name: p.name,
      baseUrl: p.baseUrl,
      apiKey: p.apiKey,
      imageModel: p.imageModel,
      chatModel: p.chatModel,
    });
    setTestResult(null);
    setShowKey(false);
  };

  const handleNewProfile = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      name: `中转渠道 ${profiles.length + 1}`,
    });
    setTestResult(null);
    setShowKey(false);
  };

  const handleTestConnection = async () => {
    if (!form.baseUrl.trim() || !form.apiKey.trim()) {
      setTestResult({ ok: false, message: "请先填写 Base URL 和 API Key" });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: form.baseUrl.trim(),
          apiKey: form.apiKey.trim(),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setTestResult({
          ok: true,
          message: `连接成功 (${data.latencyMs}ms)，共检测到 ${data.totalModels} 个可用模型`,
          discoveredModels: data.imageModels || [],
        });
      } else {
        setTestResult({
          ok: false,
          message: data.error || "连接失败，请检查接口地址或 Token",
        });
      }
    } catch {
      setTestResult({ ok: false, message: "无法连接本地代理接口" });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.baseUrl.trim() || !form.apiKey.trim()) {
      setTestResult({ ok: false, message: "Base URL 和 API Key 不能为空" });
      return;
    }

    const now = Date.now();
    const id = editingId || `profile-${now}`;
    const newProfile: ApiProfile = {
      id,
      name: form.name.trim() || "未命名渠道",
      baseUrl: form.baseUrl.trim(),
      apiKey: form.apiKey.trim(),
      imageModel: form.imageModel.trim() || "gpt-image-1",
      chatModel: form.chatModel.trim() || "gpt-4o-mini",
      createdAt: now,
    };

    const exists = profiles.some((p) => p.id === id);
    const updated = exists
      ? profiles.map((p) => (p.id === id ? newProfile : p))
      : [...profiles, newProfile];

    onSaveProfiles(updated, id);
    onClose();
  };

  const handleDelete = (id: string) => {
    const updated = profiles.filter((p) => p.id !== id);
    const nextActive =
      activeProfileId === id ? updated[0]?.id || null : activeProfileId;
    onSaveProfiles(updated, nextActive);
    if (updated.length > 0) {
      handleSelectProfile(updated[0]);
    } else {
      handleNewProfile();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-800">
                自定义 API 接入配置（OpenAI 兼容中转站）
              </h2>
              <p className="text-xs text-slate-500">
                API Key 仅存储在你的浏览器本地，请求时无状态透传，不会上传至任何第三方数据库
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
          {/* Left Profiles List */}
          <div className="border-b border-slate-100 bg-[#f6fbfa] p-4 md:col-span-4 md:border-r md:border-b-0">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">已保存渠道</span>
              <button
                type="button"
                onClick={handleNewProfile}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 transition hover:bg-teal-50"
              >
                <Plus className="h-3.5 w-3.5" />
                新增
              </button>
            </div>

            <div className="space-y-2">
              {profiles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-teal-200 bg-white/70 p-4 text-center text-xs text-slate-500">
                  暂无已保存的 API 配置，请在右侧填写并保存
                </div>
              ) : (
                profiles.map((p) => {
                  const isSelected = editingId === p.id;
                  const isActive = activeProfileId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => handleSelectProfile(p)}
                      className={`group flex cursor-pointer items-start justify-between rounded-xl border p-3 transition ${
                        isSelected
                          ? "border-teal-400 bg-teal-50/80 shadow-xs"
                          : "border-slate-200/70 bg-white hover:border-teal-200"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-slate-800">
                            {p.name}
                          </span>
                          {isActive && (
                            <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                              使用中
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                          {p.imageModel}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                          {maskApiKey(p.apiKey)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(p.id);
                        }}
                        className="ml-2 rounded p-1 text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 group-hover:opacity-100"
                        title="删除配置"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-4 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 text-[11px] leading-relaxed text-emerald-800">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                本地隐私说明
              </div>
              你的 Token 保存在当前浏览器的 LocalStorage，仅通过本地 Next.js 接口转发至你指定的 Base URL。
            </div>
          </div>

          {/* Right Form */}
          <form onSubmit={handleSave} className="space-y-4 p-6 md:col-span-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  渠道名称
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="例：中转站 A / OpenAI 官方"
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Base URL（接口地址）
                </label>
                <div className="relative">
                  <Server className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={form.baseUrl}
                    onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                    placeholder="https://your-relay.com/v1"
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-2.5 pr-3.5 pl-9 font-mono text-xs text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                API Token / Key
              </label>
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  value={form.apiKey}
                  onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-2.5 pr-10 pl-3.5 font-mono text-xs text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  生图模型 ID（可自定义输入）
                </label>
                <input
                  type="text"
                  value={form.imageModel}
                  onChange={(e) => setForm({ ...form, imageModel: e.target.value })}
                  placeholder="gpt-image-1 / dall-e-3 / flux-pro"
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 font-mono text-xs text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {COMMON_IMAGE_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setForm({ ...form, imageModel: m.id })}
                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] transition ${
                        form.imageModel === m.id
                          ? "border-teal-400 bg-teal-50 text-teal-700"
                          : "border-slate-200 bg-slate-50 text-slate-500 hover:border-teal-200 hover:text-teal-700"
                      }`}
                    >
                      {m.id}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  提示词润色模型（可选）
                </label>
                <input
                  type="text"
                  value={form.chatModel}
                  onChange={(e) => setForm({ ...form, chatModel: e.target.value })}
                  placeholder="gpt-4o-mini"
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 font-mono text-xs text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  开启「AI 自动润色翻译」时调用此文本模型优化中文提示词
                </p>
              </div>
            </div>

            {/* Test Result Box */}
            {testResult && (
              <div
                className={`rounded-xl border p-3.5 text-xs ${
                  testResult.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                <div className="flex items-start gap-2">
                  {testResult.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  )}
                  <div className="flex-1">
                    <p className="font-medium">{testResult.message}</p>
                    {testResult.discoveredModels && testResult.discoveredModels.length > 0 && (
                      <div className="mt-2">
                        <p className="mb-1.5 text-[11px] text-emerald-700">
                          检测到以下图像相关模型（点击可直接选用）：
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {testResult.discoveredModels.map((id) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setForm({ ...form, imageModel: id })}
                              className="rounded-md border border-emerald-300 bg-white px-2 py-0.5 font-mono text-[10px] text-emerald-700 transition hover:bg-emerald-100"
                            >
                              {id}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing}
                className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs font-medium text-teal-700 transition hover:bg-teal-100/70 disabled:opacity-50"
              >
                {testing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-teal-500" />
                )}
                测试连通性 & 检测模型
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-teal-500/20 transition hover:from-teal-600 hover:to-sky-600"
                >
                  保存并设为当前渠道
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
