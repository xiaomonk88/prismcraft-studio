"use client";

import React, { useMemo, useState } from "react";
import JSZip from "jszip";
import {
  CheckSquare,
  Download,
  FolderArchive,
  Heart,
  ImageIcon,
  KeyRound,
  Loader2,
  Maximize2,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import type { GeneratedImageRecord, IndustryCategory } from "@/types/studio";

interface GalleryGridProps {
  categories: IndustryCategory[];
  /** id -> name for every category, including archived ones */
  categoryNames?: Record<string, string>;
  activeIndustry: string;
  records: GeneratedImageRecord[];
  isGenerating: boolean;
  pendingCount: number;
  isLoggedIn: boolean;
  onOpenAuth: () => void;
  onPreview: (record: GeneratedImageRecord) => void;
  onToggleFavorite: (id: string) => void;
  onRemix: (record: GeneratedImageRecord) => void;
  onDelete: (id: string) => void;
  onDownloadSingle: (record: GeneratedImageRecord) => void;
}

type FilterTab = "all" | "favorites";

export function GalleryGrid({
  categories,
  categoryNames,
  activeIndustry,
  records,
  isGenerating,
  pendingCount,
  isLoggedIn,
  onOpenAuth,
  onPreview,
  onToggleFavorite,
  onRemix,
  onDelete,
  onDownloadSingle,
}: GalleryGridProps) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [zipping, setZipping] = useState(false);

  // Reset sub-filter & selection whenever switching top-level industry workspace
  React.useEffect(() => {
    setFilter("all");
    setSelectMode(false);
    setSelectedIds(new Set());
  }, [activeIndustry]);

  const filteredRecords = useMemo(() => {
    if (filter === "favorites") return records.filter((r) => r.favorite);
    return records;
  }, [records, filter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBatchDownloadZip = async () => {
    const targets = records.filter((r) => selectedIds.has(r.id));
    if (targets.length === 0) return;

    setZipping(true);
    try {
      const zip = new JSZip();
      await Promise.all(
        targets.map(async (rec, idx) => {
          const safeBase = `${idx + 1}_${rec.industry}_${rec.aspectRatio.replace(":", "x")}_${rec.id.slice(-6)}`;
          if (rec.dataUrl.startsWith("data:")) {
            const base64Data = rec.dataUrl.split(",")[1];
            if (!base64Data) return;
            const ext = rec.dataUrl.includes("image/jpeg") ? "jpg" : "png";
            zip.file(`${safeBase}.${ext}`, base64Data, { base64: true });
          } else {
            const res = await fetch(rec.dataUrl);
            if (!res.ok) return;
            const blob = await res.blob();
            const ext = blob.type.includes("jpeg") ? "jpg" : "png";
            zip.file(`${safeBase}.${ext}`, blob);
          }
        })
      );

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `prismcraft-batch-${Date.now()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setSelectMode(false);
      setSelectedIds(new Set());
    } finally {
      setZipping(false);
    }
  };

  const activeCatName =
    categories.find((c) => c.id === activeIndustry)?.name || "当前类目";

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: "all", label: `${activeCatName}全部 (${records.length})` },
    {
      id: "favorites",
      label: `已收藏 (${records.filter((r) => r.favorite).length})`,
    },
  ];

  const catLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, c.shortName));
    return map;
  }, [categories]);

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-teal-100/80 bg-white/70 px-6 py-3.5 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-teal-500 text-white shadow-xs"
                    : "text-slate-500 hover:bg-teal-50 hover:text-teal-700"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {records.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectMode(!selectMode);
                setSelectedIds(new Set());
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                selectMode
                  ? "border-teal-400 bg-teal-50 text-teal-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-teal-200 hover:bg-teal-50/50"
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              {selectMode ? "取消多选" : "批量导出"}
            </button>
          )}

          {selectMode && selectedIds.size > 0 && (
            <button
              type="button"
              onClick={handleBatchDownloadZip}
              disabled={zipping}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-500 to-sky-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-teal-600 hover:to-sky-600 disabled:opacity-50"
            >
              {zipping ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FolderArchive className="h-3.5 w-3.5" />
              )}
              打包下载 ZIP ({selectedIds.size})
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {!isLoggedIn && records.length === 0 && !isGenerating && (
          <div className="mb-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50 via-sky-50/80 to-white p-5 shadow-xs sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-800">
                  登录账号，开启云端多行业 AI 图像创作
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  登录后可查看积分余额、选择多款商业级生图模型，并在服务端持久化保存你的全部作品。
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="shrink-0 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-teal-500/20 transition hover:from-teal-600 hover:to-sky-600"
            >
              立即登录 / 注册
            </button>
          </div>
        )}

        {filteredRecords.length === 0 && !isGenerating ? (
          <div className="flex h-[55vh] flex-col items-center justify-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-teal-100 bg-white text-teal-400 shadow-xs">
              <ImageIcon className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-slate-700">
              {records.length === 0 ? "作品画廊还是空的" : "当前筛选下暂无作品"}
            </h3>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
              在左侧选择「电商 / 自媒体 / UI 品牌」行业模板并填写主体内容，点击生成即可在此实时查看与管理你的作品。
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {/* Generating Skeleton Cards */}
            {isGenerating &&
              Array.from({ length: pendingCount }).map((_, idx) => (
                <div
                  key={`skeleton-${idx}`}
                  className="relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-2xl border border-teal-200 bg-white shadow-xs"
                >
                  <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-teal-100/50 via-transparent to-sky-100/50" />
                  <Loader2 className="h-7 w-7 animate-spin text-teal-500" />
                  <span className="mt-3 text-xs font-semibold text-slate-700">
                    正在绘制第 {idx + 1} / {pendingCount} 张...
                  </span>
                  <span className="mt-1 text-[11px] text-slate-400">
                    高清出图通常需要 10~30 秒
                  </span>
                </div>
              ))}

            {/* Image Cards */}
            {filteredRecords.map((rec) => {
              const isSelected = selectedIds.has(rec.id);
              const shortLabel =
                catLabelMap.get(rec.industry) || categoryNames?.[rec.industry] || rec.industry;
              return (
                <div
                  key={rec.id}
                  onClick={() => (selectMode ? toggleSelect(rec.id) : onPreview(rec))}
                  className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition hover:shadow-md ${
                    isSelected
                      ? "border-teal-500 ring-2 ring-teal-400/30"
                      : "border-teal-100/80 hover:border-teal-300"
                  }`}
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={rec.dataUrl}
                      alt={rec.rawPrompt}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />

                    {/* Select Mode Checkbox */}
                    {selectMode && (
                      <div className="absolute top-3 left-3 z-10 rounded-lg bg-white/90 p-1 text-slate-700 shadow-sm backdrop-blur">
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-teal-600" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    )}

                    {/* Top badges */}
                    {!selectMode && (
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span className="rounded-md bg-white/85 px-2 py-0.5 text-[10px] font-medium text-slate-700 shadow-xs backdrop-blur">
                          {shortLabel} · {rec.aspectRatio}
                        </span>
                      </div>
                    )}

                    {/* Hover Overlay Actions */}
                    {!selectMode && (
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-900/75 via-slate-900/35 to-transparent p-3 pt-10 opacity-0 transition group-hover:opacity-100">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavorite(rec.id);
                            }}
                            className="rounded-lg bg-white/20 p-1.5 text-white backdrop-blur transition hover:bg-white/35"
                            title="收藏"
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${
                                rec.favorite ? "fill-rose-400 text-rose-400" : ""
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemix(rec);
                            }}
                            className="rounded-lg bg-white/20 p-1.5 text-white backdrop-blur transition hover:bg-white/35"
                            title="一键复用参数"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDownloadSingle(rec);
                            }}
                            className="rounded-lg bg-white/20 p-1.5 text-white backdrop-blur transition hover:bg-white/35"
                            title="下载原图"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPreview(rec);
                            }}
                            className="rounded-lg bg-white/20 p-1.5 text-white backdrop-blur transition hover:bg-white/35"
                            title="查看大图与参数"
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(rec.id);
                            }}
                            className="rounded-lg bg-white/20 p-1.5 text-white backdrop-blur transition hover:bg-rose-500/80"
                            title="删除"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <p className="truncate text-xs text-slate-700" title={rec.rawPrompt}>
                      {rec.rawPrompt}
                    </p>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      {rec.model}
                    </span>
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
