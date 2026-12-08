"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Layers, Sparkles, Wand2 } from "lucide-react";
import type { AspectRatioId, PublicModelTier, PublicStyle, QualityLevel } from "@/types/studio";
import { ASPECT_RATIOS, QUALITY_LEVELS } from "@/lib/styles";

interface ParameterPanelProps {
  hideAspectRatio?: boolean;
  /** Ratios allowed in the current category */
  ratios: typeof ASPECT_RATIOS;
  /** Styles allowed in the current category */
  styles: PublicStyle[];
  aspectRatio: AspectRatioId;
  quality: QualityLevel;
  styleId: string;
  count: number;
  negativePrompt: string;
  enhancePrompt: boolean;
  /** Tiers enabled for the selected model (with per-image price). */
  tiers: PublicModelTier[];
  /** Requested ratio -> actual output ratio, when the model can't produce the exact ratio. */
  actualRatios: Partial<Record<AspectRatioId, string>>;
  /** Chinese summary of the request (never the raw template prompt). */
  promptSummary: string;
  /** Admin only: loader for the exact English prompt the server will send upstream. */
  adminPreview?: { text: string | null; loading: boolean; onLoad: () => void };
  onChangeAspectRatio: (ratio: AspectRatioId) => void;
  onChangeQuality: (quality: QualityLevel) => void;
  onChangeStyle: (styleId: string) => void;
  onChangeCount: (count: number) => void;
  onChangeNegativePrompt: (val: string) => void;
  onChangeEnhancePrompt: (val: boolean) => void;
}

export function ParameterPanel({
  hideAspectRatio = false,
  ratios,
  styles,
  aspectRatio,
  quality,
  styleId,
  count,
  negativePrompt,
  enhancePrompt,
  tiers,
  actualRatios,
  promptSummary,
  adminPreview,
  onChangeAspectRatio,
  onChangeQuality,
  onChangeStyle,
  onChangeCount,
  onChangeNegativePrompt,
  onChangeEnhancePrompt,
}: ParameterPanelProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="space-y-4">
      {/* Aspect Ratio */}
      {!hideAspectRatio && (
        <div className="rounded-2xl border border-teal-100/90 bg-white p-4 shadow-xs">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">画幅比例</span>
            <span className="font-mono text-[11px] text-teal-600">
              {aspectRatio}
              {actualRatios[aspectRatio] && (
                <span className="ml-1 text-amber-600">（该模型实际输出 {actualRatios[aspectRatio]}）</span>
              )}
            </span>
          </div>
          <div
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${Math.max(ratios.length, 1)}, minmax(0, 1fr))` }}
          >
            {ratios.map((item) => {
              const active = aspectRatio === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeAspectRatio(item.id)}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border py-2.5 transition ${
                    active
                      ? "border-teal-400 bg-teal-50 text-teal-700 shadow-xs"
                      : "border-slate-200/80 bg-[#f8fcfb] text-slate-500 hover:border-teal-200 hover:text-slate-700"
                  }`}
                >
                  <div
                    className={`rounded-[3px] border ${item.boxClass} ${
                      active ? "border-teal-500 bg-teal-200/50" : "border-slate-400"
                    }`}
                  />
                  <span className="font-mono text-[11px] font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quality & Count */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
        {/* Quality / Resolution */}
        <div className="rounded-2xl border border-teal-100/90 bg-white p-4 shadow-xs">
          <div className="mb-2.5 text-xs font-semibold text-slate-700">清晰度 / 质量</div>
          <div
            className={`grid gap-1.5 ${tiers.length >= 3 ? "grid-cols-3" : tiers.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}
          >
            {QUALITY_LEVELS.filter((q) => tiers.some((t) => t.id === q.id)).map((q) => {
              const active = quality === q.id;
              const price = tiers.find((t) => t.id === q.id)?.price ?? 0;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChangeQuality(q.id)}
                  className={`rounded-xl border px-2 py-2 text-center transition ${
                    active
                      ? "border-teal-400 bg-teal-50 text-teal-700 shadow-xs"
                      : "border-slate-200/80 bg-[#f8fcfb] text-slate-500 hover:border-teal-200 hover:text-slate-700"
                  }`}
                >
                  <div className="text-xs font-semibold">{q.label}</div>
                  <div className="mt-0.5 font-mono text-[10px] opacity-80">{price} 积分/张</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Single vs Multi-image Count */}
        <div className="rounded-2xl border border-teal-100/90 bg-white p-4 shadow-xs">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Layers className="h-3.5 w-3.5 text-sky-500" />
              生成数量（单图 / 多图并发）
            </span>
            <span className="text-[11px] font-medium text-sky-600">
              {count === 1 ? "单图精绘" : `并发 ${count} 张`}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((num) => {
              const active = count === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => onChangeCount(num)}
                  className={`rounded-xl border py-2 font-mono text-xs font-semibold transition ${
                    active
                      ? "border-sky-400 bg-sky-50 text-sky-700 shadow-xs"
                      : "border-slate-200/80 bg-[#f8fcfb] text-slate-500 hover:border-sky-200 hover:text-slate-700"
                  }`}
                >
                  {num} 张
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Style Presets */}
      <div className="rounded-2xl border border-teal-100/90 bg-white p-4 shadow-xs">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Sparkles className="h-3.5 w-3.5 text-teal-500" />
            视觉风格
          </span>
          <span className="text-[11px] text-teal-600">
            {styles.find((s) => s.id === styleId)?.name}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {styles.map((style) => {
            const active = styleId === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => onChangeStyle(style.id)}
                title={style.description}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-teal-400 bg-teal-50 text-teal-800 shadow-xs"
                    : "border-slate-200/80 bg-[#f8fcfb] text-slate-600 hover:border-teal-200 hover:bg-teal-50/40"
                }`}
              >
                {style.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* AI Prompt Enhancement Toggle */}
      <div className="flex items-center justify-between rounded-2xl border border-teal-100/90 bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-500">
            <Wand2 className="h-3.5 w-3.5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-700">AI 提示词自动润色 / 翻译</div>
            <div className="text-[10px] text-slate-500">
              生图前调用同渠道文本模型优化为专业英文绘图词
            </div>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enhancePrompt}
          onClick={() => onChangeEnhancePrompt(!enhancePrompt)}
          className={`relative h-5 w-9 shrink-0 rounded-full transition ${
            enhancePrompt ? "bg-teal-500" : "bg-slate-300"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
              enhancePrompt ? "translate-x-4" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {/* Advanced: Negative Prompt & Live Compiled Prompt Preview */}
      <div className="rounded-2xl border border-teal-100/90 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex w-full items-center justify-between px-4 py-3 text-xs font-medium text-slate-500 transition hover:text-teal-700"
        >
          <span>负向提示词 & 内容摘要</span>
          {showAdvanced ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
        {showAdvanced && (
          <div className="space-y-3 border-t border-slate-100 p-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                不希望出现的元素（Negative Prompt）
              </label>
              <input
                type="text"
                value={negativePrompt}
                onChange={(e) => onChangeNegativePrompt(e.target.value)}
                placeholder="例：模糊、变形文字、杂乱背景、水印、低画质"
                className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-teal-400 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                本次生成内容摘要
              </label>
              <div className="max-h-28 overflow-y-auto rounded-xl border border-slate-200/80 bg-[#f4f9f8] p-2.5 text-[11px] leading-relaxed text-slate-600">
                {promptSummary || "填写上方场景参数后将在此显示本次生成内容摘要..."}
              </div>
            </div>
            {adminPreview && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-medium text-slate-600">
                    最终英文 Prompt（仅管理员可见）
                  </label>
                  <button
                    type="button"
                    onClick={adminPreview.onLoad}
                    disabled={adminPreview.loading}
                    className="text-[11px] font-medium text-teal-600 hover:text-teal-700 disabled:opacity-50"
                  >
                    {adminPreview.loading ? "生成中..." : adminPreview.text ? "刷新" : "查看"}
                  </button>
                </div>
                {adminPreview.text && (
                  <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200/80 bg-[#f4f9f8] p-2.5 font-mono text-[11px] leading-relaxed text-slate-600">
                    {adminPreview.text}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
