"use client";

import React from "react";
import { Globe } from "lucide-react";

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
