"use client";

import React, { useState } from "react";
import { AlertCircle, CheckSquare, Globe, Loader2, Tags, X } from "lucide-react";

export interface SimpleCategory {
  id: string;
  name: string;
  shortName?: string;
  enabled?: boolean;
}

interface SelectorProps {
  categories: SimpleCategory[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  label?: string;
  hint?: string;
}

/**
 * Unified industry applicability picker:
 * - [] = universal (all industries, including future ones)
 * - [id] = single industry
 * - [id1, id2, ...] = multiple industries
 */
export function IndustryScopeSelector({
  categories,
  value,
  onChange,
  disabled = false,
  label = "适用行业",
  hint,
}: SelectorProps) {
  const isUniversal = value.length === 0;

  const toggleCategory = (catId: string) => {
    if (disabled) return;
    if (isUniversal) {
      onChange([catId]);
      return;
    }
    const next = value.includes(catId)
      ? value.filter((id) => id !== catId)
      : [...value, catId];
    onChange(next);
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">{label}</span>
        <span className={`text-[11px] ${isUniversal ? "text-emerald-600" : "text-teal-600"}`}>
          {isUniversal
            ? "通用（全部行业可用）"
            : value.length === 1
              ? "仅限 1 个行业"
              : `已选 ${value.length} 个行业`}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange([])}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            isUniversal
              ? "border-emerald-400 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
          } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
        >
          <Globe className="h-3 w-3" />
          全部行业（通用）
        </button>
        {categories.map((cat) => {
          const active = !isUniversal && value.includes(cat.id);
          return (
            <button
              key={cat.id}
              type="button"
              disabled={disabled}
              onClick={() => toggleCategory(cat.id)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs transition ${
                active
                  ? "border-teal-400 bg-teal-50 font-semibold text-teal-800"
                  : "border-slate-200 bg-white text-slate-600 hover:border-teal-200"
              } ${cat.enabled === false ? "opacity-60" : ""} ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>
      {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

export function IndustryScopeBadges({
  industryIds,
  categories,
}: {
  industryIds: string[];
  categories: SimpleCategory[];
}) {
  if (!industryIds || industryIds.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
        <Globe className="h-2.5 w-2.5" />
        通用
      </span>
    );
  }
  const byId = new Map(categories.map((c) => [c.id, c.shortName || c.name]));
  const labels = industryIds.map((id) => byId.get(id)).filter((x): x is string => Boolean(x));

  if (labels.length === 0) {
    return (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
        已归档行业
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {labels.map((label, idx) => (
        <span
          key={`${label}-${idx}`}
          className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700"
        >
          {label}
        </span>
      ))}
    </span>
  );
}

export function IndustryFilterBar({
  categories,
  value,
  onChange,
}: {
  categories: SimpleCategory[];
  value: string;
  onChange: (next: string) => void;
}) {
  const pill = (id: string, label: string) => {
    const active = value === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => onChange(id)}
        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
          active
            ? "bg-teal-500 text-white shadow-xs"
            : "border border-slate-200 bg-white text-slate-600 hover:border-teal-300"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {pill("all", "全部")}
      {pill("universal", "通用")}
      {categories.map((c) => pill(c.id, c.shortName || c.name))}
    </div>
  );
}

export function matchesAdminIndustryFilter(
  industryIds: string[],
  filter: string
): boolean {
  if (filter === "all") return true;
  if (filter === "universal") return industryIds.length === 0;
  return industryIds.length === 0 || industryIds.includes(filter);
}

export function BatchIndustryBar({
  selectedCount,
  totalVisibleCount,
  allVisibleSelected,
  onToggleAll,
  onClear,
  onOpenBatch,
}: {
  selectedCount: number;
  totalVisibleCount: number;
  allVisibleSelected: boolean;
  onToggleAll: () => void;
  onClear: () => void;
  onOpenBatch: () => void;
}) {
  if (totalVisibleCount === 0 && selectedCount === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-teal-50 bg-[#f9fdfc] px-5 py-2.5 text-xs">
      <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-600 select-none">
        <input
          type="checkbox"
          checked={allVisibleSelected && totalVisibleCount > 0}
          onChange={onToggleAll}
          className="h-4 w-4 rounded accent-teal-500"
        />
        <span>全选当前列表（{totalVisibleCount}）</span>
      </label>
      {selectedCount > 0 && (
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
            <CheckSquare className="h-3.5 w-3.5" />
            已选 {selectedCount} 项
          </span>
          <button
            type="button"
            onClick={onOpenBatch}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
          >
            <Tags className="h-3.5 w-3.5" />
            批量设置适用行业
          </button>
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-700"
          >
            取消
          </button>
        </div>
      )}
    </div>
  );
}

export function BatchIndustryModal({
  resource,
  resourceLabel,
  ids,
  categories,
  onClose,
  onSaved,
}: {
  resource: "materials" | "styles" | "layouts" | "models";
  resourceLabel: string;
  ids: string[];
  categories: SimpleCategory[];
  onClose: () => void;
  onSaved: (updated: number) => void;
}) {
  const [industryIds, setIndustryIds] = useState<string[]>([]);
  const [mode, setMode] = useState<"replace" | "add">("replace");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleApply = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/industry-scope", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource, ids, industryIds, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "批量更新失败");
        return;
      }
      onSaved(data.updated ?? ids.length);
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg space-y-4 rounded-3xl border border-teal-100 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              批量设置适用行业（已选 {ids.length} 个{resourceLabel}）
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              一次修改所有勾选项目的行业归属
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#f4faf9] p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode("replace")}
            className={`rounded-lg py-2 font-semibold transition ${
              mode === "replace"
                ? "bg-white text-teal-700 shadow-xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            覆盖为所选行业
          </button>
          <button
            type="button"
            onClick={() => setMode("add")}
            className={`rounded-lg py-2 font-semibold transition ${
              mode === "add"
                ? "bg-white text-teal-700 shadow-xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            在原有基础上追加
          </button>
        </div>

        <IndustryScopeSelector
          categories={categories}
          value={industryIds}
          onChange={setIndustryIds}
          hint={
            mode === "add"
              ? "追加模式：保留各项目原有的适用行业，并额外开放给上面选中的行业"
              : "覆盖模式：将所有选中项的适用行业直接设为上面的选择"
          }
        />

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100"
          >
            取消
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-60"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            应用到 {ids.length} 项
          </button>
        </div>
      </div>
    </div>
  );
}
