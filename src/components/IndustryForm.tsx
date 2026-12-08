"use client";

import React, { useState } from "react";
import { BookmarkPlus, Trash2, Sparkles } from "lucide-react";
import type { IndustryPreset } from "@/types/studio";

interface IndustryFormProps {
  presets: IndustryPreset[];
  activePreset: IndustryPreset;
  fieldValues: Record<string, string>;
  onSelectPreset: (preset: IndustryPreset) => void;
  onChangeField: (key: string, value: string) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: string) => void;
}

export function IndustryForm({
  presets,
  activePreset,
  fieldValues,
  onSelectPreset,
  onChangeField,
  onSaveCustomPreset,
  onDeleteCustomPreset,
}: IndustryFormProps) {
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [customName, setCustomName] = useState("");

  const handleConfirmSave = () => {
    const trimmed = customName.trim();
    if (!trimmed) return;
    onSaveCustomPreset(trimmed);
    setCustomName("");
    setSavingTemplate(false);
  };

  return (
    <div className="space-y-4">
      {/* Compact Dropdown Sub-preset Selector */}
      <div className="rounded-2xl border border-teal-100/90 bg-white p-4 shadow-xs">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">行业细分场景</span>
          <div className="flex items-center gap-1.5">
            {activePreset.isCustom && (
              <button
                type="button"
                onClick={() => onDeleteCustomPreset(activePreset.id)}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-rose-500 transition hover:bg-rose-50"
                title="删除此自定义模板"
              >
                <Trash2 className="h-3 w-3" />
                删除
              </button>
            )}
            <button
              type="button"
              onClick={() => setSavingTemplate((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-teal-600 transition hover:bg-teal-50"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              存为我的模板
            </button>
          </div>
        </div>

        {savingTemplate && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 p-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="输入自定义模板名称..."
              className="flex-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-teal-500"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleConfirmSave();
                }
              }}
            />
            <button
              type="button"
              onClick={handleConfirmSave}
              className="rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-600"
            >
              保存
            </button>
          </div>
        )}

        <select
          value={activePreset.id}
          onChange={(e) => {
            const matched = presets.find((p) => p.id === e.target.value);
            if (matched) onSelectPreset(matched);
          }}
          className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
        >
          {presets.map((preset) => {
            const tag = preset.isCustom
              ? " [我的模板]"
              : preset.materialItemCount && preset.materialItemCount > 0
                ? ` [素材库·${preset.materialItemCount}图]`
                : "";
            return (
              <option key={preset.id} value={preset.id} className="bg-white text-slate-800">
                {preset.name}
                {tag}
              </option>
            );
          })}
        </select>

        {activePreset.description && (
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {activePreset.description}
          </p>
        )}
      </div>

      {/* Dynamic Fields */}
      <div className="space-y-3 rounded-2xl border border-teal-100/90 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Sparkles className="h-3.5 w-3.5 text-teal-500" />
          <span>场景参数配置</span>
        </div>

        {activePreset.fields.map((field) => {
          const val = fieldValues[field.key] ?? field.defaultValue ?? "";
          return (
            <div key={field.key}>
              <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600">
                <span>
                  {field.label}
                  {field.required && <span className="ml-1 text-rose-500">*</span>}
                </span>
              </label>

              {field.type === "select" && field.options ? (
                <select
                  value={val}
                  onChange={(e) => onChangeField(field.key, e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                >
                  {field.options.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-white text-slate-800">
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : field.type === "textarea" ? (
                <textarea
                  rows={4}
                  value={val}
                  onChange={(e) => onChangeField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 text-xs leading-relaxed text-slate-800 placeholder-slate-400 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
              ) : (
                <input
                  type="text"
                  value={val}
                  onChange={(e) => onChangeField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
