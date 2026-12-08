"use client";

import React from "react";
import { Type } from "lucide-react";

export const ADD_TEXT_MAX = 60;

interface Props {
  text: string;
  placement: "product" | "scene";
  /** Printing on the product needs a subject image */
  hasSubject: boolean;
  onChangeText: (v: string) => void;
  onChangePlacement: (v: "product" | "scene") => void;
}

/**
 * Text to render in the image. Kept separate from the product description so the model
 * gets an explicit "add this text" instruction instead of reading it as existing appearance.
 */
export function AddTextPanel({ text, placement, hasSubject, onChangeText, onChangePlacement }: Props) {
  const effective = hasSubject ? placement : "scene";
  const opt = (id: "product" | "scene", label: string, disabled = false) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChangePlacement(id)}
      title={disabled ? "需要先上传主体图" : undefined}
      className={`rounded-lg border px-2.5 py-1.5 text-xs transition disabled:cursor-not-allowed disabled:opacity-40 ${
        effective === id
          ? "border-teal-400 bg-teal-50 font-semibold text-teal-800"
          : "border-slate-200 bg-[#f8fcfb] text-slate-600 hover:border-teal-200"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="rounded-2xl border border-teal-100/90 bg-white p-4 shadow-xs">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Type className="h-3.5 w-3.5 text-teal-500" />
          画面文字（可选）
        </span>
        <span className="font-mono text-[10px] text-slate-400">
          {text.length}/{ADD_TEXT_MAX}
        </span>
      </div>
      <input
        type="text"
        value={text}
        maxLength={ADD_TEXT_MAX}
        onChange={(e) => onChangeText(e.target.value)}
        placeholder="要加到图上的文字，例：迷迷香水"
        className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-teal-400 focus:bg-white"
      />
      {text.trim() && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500">位置：</span>
          {opt("product", "印在商品上（瓶身 / 包装）", !hasSubject)}
          {opt("scene", "作为画面标题")}
        </div>
      )}
      <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
        想加到图上的字请填在这里，不要写进上面的商品描述。AI 写字不保证每次完全准确，越短越稳；需要严格的品牌字体时建议出图后再叠加。
      </p>
    </div>
  );
}
