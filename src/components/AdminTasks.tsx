"use client";

import React, { useEffect, useState } from "react";
import { Loader2, RefreshCw, Search } from "lucide-react";

interface AdminTaskRow {
  id: string;
  userEmail: string;
  username: string;
  modelDisplayName: string;
  industry: string;
  presetName: string;
  mode: string;
  aspectRatio: string;
  quality: string;
  rawPrompt: string;
  status: string;
  requestedCount: number;
  succeededCount: number;
  totalCharged: number;
  refundedAmount: number;
  errorMessage: string | null;
  createdAt: number;
  finishedAt: number | null;
  assetIds: string[];
}

interface Summary {
  total: number;
  running: number;
  success: number;
  partial: number;
  failed: number;
  netCredits: number;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  RUNNING: { label: "生成中", cls: "bg-sky-50 text-sky-700" },
  PENDING: { label: "排队中", cls: "bg-sky-50 text-sky-700" },
  SUCCESS: { label: "成功", cls: "bg-emerald-50 text-emerald-700" },
  PARTIAL: { label: "部分成功", cls: "bg-amber-50 text-amber-700" },
  FAILED: { label: "失败", cls: "bg-rose-50 text-rose-700" },
};

const fmtTime = (t: number) =>
  new Date(t).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function AdminTasks() {
  const [tasks, setTasks] = useState<AdminTaskRow[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [categoryNames, setCategoryNames] = useState<Record<string, string>>({});
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(30);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  // Bump to re-fetch the same filters (refresh button)
  const [reloadTick, setReloadTick] = useState(0);
  const requestKey = JSON.stringify({ page, status, category, query, reloadTick });
  const [loadedKey, setLoadedKey] = useState("");
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    if (category) params.set("category", category);
    if (query) params.set("q", query);
    fetch(`/api/admin/tasks?${params}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setTasks(data.tasks || []);
        setSummary(data.summary || null);
        setTotal(data.total || 0);
        setPageSize(data.pageSize || 30);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [page, status, category, query, requestKey]);

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => r.json())
      .then((d) => setCategoryNames(d.categoryNames || {}))
      .catch(() => {});
  }, []);

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const select = "rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-400";

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          {[
            ["近 24 小时任务", summary.total, "text-slate-900"],
            ["生成中", summary.running, "text-sky-700"],
            ["成功", summary.success, "text-emerald-700"],
            ["部分成功", summary.partial, "text-amber-700"],
            ["失败", summary.failed, "text-rose-700"],
            ["实收积分", summary.netCredits, "text-teal-700"],
          ].map(([label, value, cls]) => (
            <div key={label as string} className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs">
              <div className="text-[11px] text-slate-500">{label}</div>
              <div className={`mt-1 font-mono text-xl font-bold ${cls}`}>{value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-3xl border border-teal-100 bg-white shadow-xs">
        <div className="flex flex-wrap items-center gap-2 border-b border-teal-50 px-5 py-3">
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={select}>
            <option value="">全部状态</option>
            <option value="RUNNING">生成中</option>
            <option value="SUCCESS">成功</option>
            <option value="PARTIAL">部分成功</option>
            <option value="FAILED">失败</option>
          </select>
          <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className={select}>
            <option value="">全部类目</option>
            {Object.entries(categoryNames).map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setQuery(q.trim());
            }}
            className="flex items-center gap-1"
          >
            <div className="relative">
              <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="用户邮箱 / 昵称 / 任务 ID"
                className={`${select} w-60 pl-8`}
              />
            </div>
            <button type="submit" className="rounded-xl bg-teal-500 px-3 py-2 text-xs font-semibold text-white">搜索</button>
          </form>
          <button onClick={() => setReloadTick((t) => t + 1)} className="ml-auto inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            刷新
          </button>
        </div>

        {loading && tasks.length === 0 ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-teal-500" />
          </div>
        ) : tasks.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">没有符合条件的任务</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-teal-100 bg-[#f7fbfa] font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">时间</th>
                  <th className="px-4 py-3">用户</th>
                  <th className="px-4 py-3">类目 / 场景</th>
                  <th className="px-4 py-3">模型 / 参数</th>
                  <th className="px-4 py-3">状态</th>
                  <th className="px-4 py-3">张数</th>
                  <th className="px-4 py-3">扣费 / 退款</th>
                  <th className="px-4 py-3">失败原因</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => {
                  const meta = STATUS_META[t.status] || { label: t.status, cls: "bg-slate-100 text-slate-600" };
                  const open = expanded === t.id;
                  return (
                    <React.Fragment key={t.id}>
                      <tr onClick={() => setExpanded(open ? null : t.id)} className="cursor-pointer align-top hover:bg-[#f9fdfc]">
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                          {fmtTime(t.createdAt)}
                          {t.finishedAt && (
                            <div className="text-[10px] text-slate-400">耗时 {Math.round((t.finishedAt - t.createdAt) / 1000)}s</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">{t.username}</div>
                          <div className="text-[10px] text-slate-400">{t.userEmail}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800">{categoryNames[t.industry] || t.industry}</div>
                          <div className="text-[10px] text-slate-400">
                            {t.presetName}
                            {t.mode === "pro" && " · 专业模式"}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800">{t.modelDisplayName}</div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {t.aspectRatio} · {t.quality}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.cls}`}>{meta.label}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700">
                          {t.succeededCount}/{t.requestedCount}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          <span className="text-slate-800">{t.totalCharged}</span>
                          {t.refundedAmount > 0 && <span className="text-emerald-600"> / -{t.refundedAmount}</span>}
                        </td>
                        <td className="max-w-xs px-4 py-3 text-rose-600">
                          <div className="line-clamp-2">{t.errorMessage}</div>
                        </td>
                      </tr>
                      {open && (
                        <tr className="bg-[#f9fdfc]">
                          <td colSpan={8} className="px-4 pb-4">
                            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                              <div className="font-mono text-[11px] text-slate-500">任务 ID：{t.id}</div>
                              <div className="text-slate-700">{t.rawPrompt}</div>
                              {t.errorMessage && <div className="text-rose-600">失败原因：{t.errorMessage}</div>}
                              {t.assetIds.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                  {t.assetIds.map((id) => (
                                    <a key={id} href={`/api/assets/${id}`} target="_blank" rel="noreferrer">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img src={`/api/assets/${id}`} alt="" className="h-24 w-24 rounded-lg border border-slate-200 object-cover" />
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-teal-50 px-5 py-3 text-xs text-slate-500">
          <span>共 {total} 条，点击行查看详情和成图</span>
          <div className="flex items-center gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
              上一页
            </button>
            <span className="font-mono">
              {page} / {pages}
            </span>
            <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
              下一页
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
