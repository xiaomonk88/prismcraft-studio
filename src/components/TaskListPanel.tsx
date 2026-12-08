"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  ListChecks,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import type {
  GeneratedImageRecord,
  GenerationTaskRecord,
  IndustryCategory,
} from "@/types/studio";

interface TaskListPanelProps {
  tasks: GenerationTaskRecord[];
  categories: IndustryCategory[];
  /** id -> name for every category, including archived ones */
  categoryNames?: Record<string, string>;
  onPreviewAsset: (record: GeneratedImageRecord) => void;
  onRemixAsset: (record: GeneratedImageRecord) => void;
}

type TaskFilter = "all" | "running" | "success" | "failed";

export function TaskListPanel({
  tasks,
  categories,
  categoryNames,
  onPreviewAsset,
  onRemixAsset,
}: TaskListPanelProps) {
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [copiedTaskId, setCopiedTaskId] = useState<string | null>(null);

  const handleCopyTaskId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedTaskId(id);
    setTimeout(() => setCopiedTaskId(null), 1600);
  };

  const catNameMap = useMemo(() => {
    const m = new Map<string, string>(Object.entries(categoryNames || {}));
    categories.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [categories, categoryNames]);

  const runningCount = tasks.filter(
    (t) => t.status === "PENDING" || t.status === "RUNNING"
  ).length;

  const filteredTasks = useMemo(() => {
    if (filter === "all") return tasks;
    if (filter === "running") {
      return tasks.filter((t) => t.status === "PENDING" || t.status === "RUNNING");
    }
    if (filter === "success") {
      return tasks.filter((t) => t.status === "SUCCESS");
    }
    return tasks.filter((t) => t.status === "FAILED" || t.status === "PARTIAL");
  }, [tasks, filter]);

  return (
    <div className="flex h-full flex-col">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-teal-100/80 bg-white/70 px-6 py-3 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `全部任务 (${tasks.length})` },
              { id: "running", label: `生成中 (${runningCount})` },
              { id: "success", label: "已完成" },
              { id: "failed", label: "异常 / 已退款" },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-teal-500 text-white shadow-xs"
                    : "text-slate-500 hover:bg-teal-50 hover:text-teal-700"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-slate-400">
          支持多任务并行提交，生成中可继续新建任务
        </span>
      </div>

      {/* Tasks List */}
      <div className="flex-1 overflow-y-auto p-6">
        {filteredTasks.length === 0 ? (
          <div className="flex h-[50vh] flex-col items-center justify-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-100 bg-white text-teal-400 shadow-xs">
              <ListChecks className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-700">暂无任务记录</h3>
            <p className="mt-1 text-xs text-slate-500">
              在左侧配置参数点击「立即生成」后，每个任务的状态、参数与积分明细都会实时显示在这里
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredTasks.map((task) => {
              const isRunning = task.status === "PENDING" || task.status === "RUNNING";
              const isSuccess = task.status === "SUCCESS";
              const isPartial = task.status === "PARTIAL";
              const netCharged = Math.max(0, task.totalCharged - task.refundedAmount);
              const durationSec =
                task.finishedAt && task.createdAt
                  ? Math.max(1, Math.round((task.finishedAt - task.createdAt) / 1000))
                  : null;
              const industryName = catNameMap.get(task.industry) || task.industry;

              return (
                <div
                  key={task.id}
                  className={`rounded-2xl border bg-white p-5 shadow-xs transition ${
                    isRunning ? "border-teal-300 ring-1 ring-teal-200/70" : "border-teal-100"
                  }`}
                >
                  {/* Top Row: Status + Meta + Credits */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {isRunning ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-500" />
                          生成中...
                        </span>
                      ) : isSuccess ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          已完成 ({task.succeededCount}/{task.requestedCount} 张)
                        </span>
                      ) : isPartial ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                          <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                          部分成功 ({task.succeededCount}/{task.requestedCount} 张)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                          <XCircle className="h-3.5 w-3.5 text-rose-500" />
                          生成失败
                        </span>
                      )}

                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {industryName} · {task.presetName}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopyTaskId(task.id)}
                        title="点击复制任务 ID"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-500 transition hover:border-teal-300 hover:text-teal-700"
                      >
                        <span>ID: {task.id}</span>
                        {copiedTaskId === task.id ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>

                      <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-mono text-[11px] font-medium text-sky-700">
                        {task.modelDisplayName}
                      </span>

                      <span className="rounded-lg border border-slate-200 bg-[#f8fcfb] px-2 py-0.5 font-mono text-[11px] text-slate-600">
                        {task.aspectRatio} · {task.quality.toUpperCase()} ·{" "}
                        {task.mode === "pro" ? "专业画板" : "普通模式"}
                      </span>
                    </div>

                    {/* Credits & Time */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-mono font-semibold text-slate-700">
                        <Coins className="h-3.5 w-3.5 text-teal-600" />
                        {isRunning
                          ? `预扣 -${task.totalCharged} 积分`
                          : `实扣 -${netCharged} 积分`}
                      </span>
                      {task.refundedAmount > 0 && (
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono font-semibold text-emerald-700">
                          已退还 +{task.refundedAmount} 积分
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        {new Date(task.createdAt).toLocaleTimeString("zh-CN")}
                        {durationSec !== null && ` · 耗时 ${durationSec}s`}
                      </span>
                    </div>
                  </div>

                  {/* Prompt Preview */}
                  {task.rawPrompt && (
                    <p className="mt-3 line-clamp-2 rounded-xl bg-[#f7fbfa] px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                      {task.rawPrompt}
                    </p>
                  )}

                  {/* Error Message */}
                  {task.errorMessage && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                      <span>失败原因：{task.errorMessage}</span>
                    </div>
                  )}

                  {/* Generated Assets Thumbnails / Running Placeholders */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {isRunning &&
                        Array.from({ length: task.requestedCount }).map((_, idx) => (
                          <div
                            key={idx}
                            className="flex h-20 w-20 flex-col items-center justify-center rounded-xl border border-teal-200 bg-teal-50/50 text-[10px] text-teal-600"
                          >
                            <Loader2 className="h-4 w-4 animate-spin text-teal-500" />
                            <span className="mt-1">绘制中</span>
                          </div>
                        ))}

                      {!isRunning &&
                        task.assets.map((asset) => (
                          <div
                            key={asset.id}
                            onClick={() => onPreviewAsset(asset)}
                            className="group relative h-20 w-20 cursor-pointer overflow-hidden rounded-xl border border-teal-200 bg-slate-100 shadow-xs transition hover:scale-105 hover:border-teal-400"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={asset.dataUrl}
                              alt={asset.rawPrompt}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ))}
                    </div>

                    {task.assets[0] && (
                      <button
                        type="button"
                        onClick={() => onRemixAsset(task.assets[0])}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        复用此任务参数
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
