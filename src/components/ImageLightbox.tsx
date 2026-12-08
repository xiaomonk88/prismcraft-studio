"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Heart,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type { GeneratedImageRecord } from "@/types/studio";

interface ImageLightboxProps {
  record: GeneratedImageRecord | null;
  /** id -> name for every category, including archived ones */
  categoryNames?: Record<string, string>;
  /** style id -> name */
  styleNames?: Record<string, string>;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onRemix: (record: GeneratedImageRecord) => void;
  onDelete: (id: string) => void;
  onDownload: (record: GeneratedImageRecord) => void;
}

export function ImageLightbox({
  record,
  categoryNames,
  styleNames,
  onClose,
  onToggleFavorite,
  onRemix,
  onDelete,
  onDownload,
}: ImageLightboxProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!record) return null;

  const industryInfo = {
    label: categoryNames?.[record.industry] || record.industry,
    accent: "text-teal-600",
  };
  const styleName = styleNames?.[record.styleId] || (record.styleId === "none" ? "无额外风格" : "已下架风格");

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-2xl lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Image Stage */}
        <div className="relative flex flex-1 items-center justify-center bg-[#eef6f5] p-4 lg:p-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={record.dataUrl}
            alt={record.rawPrompt}
            className="max-h-[75vh] max-w-full rounded-xl object-contain shadow-lg"
          />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 rounded-xl bg-white/85 p-2 text-slate-600 shadow-sm backdrop-blur transition hover:bg-white hover:text-slate-900 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Metadata Sidebar */}
        <div className="flex w-full flex-col border-t border-slate-100 bg-white lg:w-96 lg:border-t-0 lg:border-l">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <span className={`text-xs font-semibold ${industryInfo.accent}`}>
                {industryInfo.label} · {record.presetName}
              </span>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {new Date(record.createdAt).toLocaleString("zh-CN")}
              </p>
            </div>
            <button
              onClick={onClose}
              className="hidden rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
            {/* Spec Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-teal-100/80 bg-[#f6fbfa] p-2.5">
                <div className="text-[10px] text-slate-400">模型</div>
                <div className="mt-0.5 truncate font-mono text-slate-700">{record.model}</div>
              </div>
              <div className="rounded-xl border border-teal-100/80 bg-[#f6fbfa] p-2.5">
                <div className="text-[10px] text-slate-400">画幅 / 分辨率</div>
                <div className="mt-0.5 font-mono text-slate-700">
                  {record.aspectRatio} · {record.resolvedSize}
                </div>
              </div>
              <div className="rounded-xl border border-teal-100/80 bg-[#f6fbfa] p-2.5">
                <div className="text-[10px] text-slate-400">画质档位</div>
                <div className="mt-0.5 uppercase text-slate-700">{record.quality}</div>
              </div>
              <div className="rounded-xl border border-teal-100/80 bg-[#f6fbfa] p-2.5">
                <div className="text-[10px] text-slate-400">视觉风格</div>
                <div className="mt-0.5 text-slate-700">{styleName}</div>
              </div>
            </div>

            {/* Human readable summary (always visible) */}
            {record.rawPrompt && (
              <div>
                <div className="mb-1.5 font-semibold text-slate-700">生成内容摘要</div>
                <div className="rounded-xl border border-slate-200/80 bg-[#f6fbfa] p-3 leading-relaxed text-slate-600">
                  {record.rawPrompt}
                </div>
              </div>
            )}

            {/* Compiled Prompt (admins only — the API omits it for normal users) */}
            {record.compiledPrompt && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-semibold text-slate-700">最终生图 Prompt（仅管理员可见）</span>
                <button
                  onClick={() => handleCopy(record.compiledPrompt || "", "compiled")}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-teal-600"
                >
                  {copiedField === "compiled" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      已复制
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      复制
                    </>
                  )}
                </button>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-[#f6fbfa] p-3 leading-relaxed text-slate-600">
                {record.compiledPrompt}
              </div>
            </div>
            )}

            {/* Revised Prompt if returned by DALL-E 3 */}
            {record.revisedPrompt && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-semibold text-slate-700">模型修订后 Prompt</span>
                  <button
                    onClick={() => handleCopy(record.revisedPrompt!, "revised")}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-teal-600"
                  >
                    {copiedField === "revised" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        已复制
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        复制
                      </>
                    )}
                  </button>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-[#f6fbfa] p-3 leading-relaxed text-slate-500">
                  {record.revisedPrompt}
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-4">
            <button
              onClick={() => onDownload(record)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:from-teal-600 hover:to-sky-600"
            >
              <Download className="h-4 w-4" />
              下载原图
            </button>
            <button
              onClick={() => {
                onRemix(record);
                onClose();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2.5 text-xs font-medium text-teal-700 transition hover:bg-teal-100/70"
            >
              <RotateCcw className="h-4 w-4" />
              复用参数
            </button>
            <button
              onClick={() => onToggleFavorite(record.id)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                record.favorite
                  ? "border-rose-200 bg-rose-50 text-rose-600"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${record.favorite ? "fill-rose-500" : ""}`} />
              {record.favorite ? "已收藏" : "收藏"}
            </button>
            <button
              onClick={() => {
                onDelete(record.id);
                onClose();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              删除记录
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
