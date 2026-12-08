"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

interface ReferenceStylePanelProps {
  isLoggedIn: boolean;
  industryLabel: string;
  learnedStylePrompt: string;
  learnedSummaryZh: string;
  onChangeLearnedStyle: (stylePrompt: string, summaryZh: string) => void;
  onRequireLogin: () => void;
}

async function compressImageToDataUrl(file: File, maxDim = 768): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ReferenceStylePanel({
  isLoggedIn,
  industryLabel,
  learnedStylePrompt,
  learnedSummaryZh,
  onChangeLearnedStyle,
  onRequireLogin,
}: ReferenceStylePanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [samples, setSamples] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const remainingSlots = Math.max(0, 3 - samples.length);
    const selected = Array.from(fileList)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, remainingSlots);

    if (selected.length === 0) return;

    try {
      const compressed = await Promise.all(selected.map((f) => compressImageToDataUrl(f)));
      setSamples((prev) => [...prev, ...compressed].slice(0, 3));
    } catch {
      setError("读取样图失败，请换一张图片重试");
    }
  };

  const handleAnalyze = async () => {
    setError(null);
    if (!isLoggedIn) {
      onRequireLogin();
      setError("请先登录账号后再使用样图风格分析");
      return;
    }
    if (samples.length === 0) {
      setError("请先上传 1~3 张你喜欢的参考样图");
      return;
    }

    setAnalyzing(true);
    try {
      const res = await fetch("/api/analyze-reference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: samples,
          industryLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.stylePrompt) {
        throw new Error(data.error || "样图风格提取失败");
      }
      onChangeLearnedStyle(data.stylePrompt, data.summaryZh || "已提取样图风格特征");
    } catch (err) {
      setError(err instanceof Error ? err.message : "样图分析失败");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="rounded-2xl border border-teal-100/90 bg-white p-4 shadow-xs">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-teal-500" />
          <span className="text-xs font-semibold text-slate-700">
            风格参考图（只学风格，不保留图中内容）
          </span>
        </div>
        {learnedStylePrompt && (
          <button
            type="button"
            onClick={() => onChangeLearnedStyle("", "")}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-slate-400 hover:bg-rose-50 hover:text-rose-500"
          >
            <Trash2 className="h-3 w-3" />
            清除风格
          </button>
        )}
      </div>

      <p className="mb-3 text-[11px] leading-relaxed text-slate-500">
        上传 1~3 张喜欢的标杆样图，AI 自动提取色调、光影、构图与质感基因，并自动融合到后续生图中（可连同模板一起保存）。
      </p>

      {/* Upload & Thumbnails Row */}
      <div className="flex items-center gap-2">
        {samples.map((src, idx) => (
          <div
            key={idx}
            className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-teal-200 bg-slate-100"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={`样图 ${idx + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => setSamples((prev) => prev.filter((_, i) => i !== idx))}
              className="absolute top-1 right-1 rounded-full bg-slate-900/65 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
              title="移除样图"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}

        {samples.length < 3 && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-16 flex-1 items-center justify-center gap-1.5 rounded-xl border border-dashed border-teal-300 bg-[#f6fbfa] px-3 text-xs font-medium text-teal-700 transition hover:border-teal-400 hover:bg-teal-50/70"
          >
            <ImagePlus className="h-4 w-4 text-teal-500" />
            <span>{samples.length === 0 ? "上传样图 (最多3张)" : "继续添加"}</span>
          </button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {/* Extract Button */}
      {samples.length > 0 && (
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100/80 disabled:opacity-50"
        >
          {analyzing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>AI 正在分析样图色调、光影与构图...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-sky-500" />
              <span>AI 提取样图视觉风格（Style DNA）</span>
            </>
          )}
        </button>
      )}

      {error && (
        <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 p-2 text-[11px] text-rose-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Learned Style DNA Result */}
      {learnedStylePrompt && (
        <div className="mt-3 space-y-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3">
          {learnedSummaryZh && (
            <div className="text-[11px] leading-relaxed text-emerald-800">
              <span className="font-semibold text-emerald-700">已学到的风格：</span>
              {learnedSummaryZh}
            </div>
          )}
          <textarea
            rows={3}
            value={learnedStylePrompt}
            onChange={(e) => onChangeLearnedStyle(e.target.value, learnedSummaryZh)}
            className="w-full resize-none rounded-lg border border-emerald-200 bg-white p-2 font-mono text-[10px] leading-relaxed text-slate-600 outline-none focus:border-teal-400"
          />
          <p className="text-[10px] text-emerald-700/80">
            生图时将自动注入以上视觉基因，点击上方「存为我的模板」可永久复用这套样图风格。
          </p>
        </div>
      )}
    </div>
  );
}
