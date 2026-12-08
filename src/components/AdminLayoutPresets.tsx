"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Grid3X3,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type { AspectRatioId, IndustryCategory, LayoutRegion } from "@/types/studio";
import { ProLayoutCanvas } from "./ProLayoutCanvas";
import {
  BatchIndustryBar,
  BatchIndustryModal,
  IndustryFilterBar,
  IndustryScopeBadges,
  IndustryScopeSelector,
  matchesAdminIndustryFilter,
} from "./IndustryScopeSelector";

interface AdminLayoutRow {
  id: string;
  name: string;
  industry: string;
  industryIds: string[];
  aspectRatio: AspectRatioId;
  sceneHint: string;
  regions: Omit<LayoutRegion, "id">[];
  enabled: boolean;
  sortOrder: number;
}

interface AdminLayoutPresetsProps {
  onNotify: (msg: string) => void;
  onCountChange?: (count: number) => void;
  initialIndustryFilter?: string;
}

export function AdminLayoutPresets({
  onNotify,
  onCountChange,
  initialIndustryFilter = "all",
}: AdminLayoutPresetsProps) {
  const [layouts, setLayouts] = useState<AdminLayoutRow[]>([]);
  const [categories, setCategories] = useState<IndustryCategory[]>([]);
  const [industryFilter, setIndustryFilter] = useState<string>(initialIndustryFilter);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Active editor state
  const [editName, setEditName] = useState("");
  const [editIndustryIds, setEditIndustryIds] = useState<string[]>([]);
  const [editRatio, setEditRatio] = useState<AspectRatioId>("3:4");
  const [editSceneHint, setEditSceneHint] = useState("");
  const [editRegions, setEditRegions] = useState<LayoutRegion[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [layRes, catRes] = await Promise.all([
        fetch("/api/admin/layouts"),
        fetch("/api/admin/categories"),
      ]);
      const [layData, catData] = await Promise.all([layRes.json(), catRes.json()]);
      if (Array.isArray(catData.categories)) {
        setCategories(catData.categories);
      }
      if (Array.isArray(layData.layouts)) {
        setLayouts(layData.layouts);
        onCountChange?.(layData.layouts.length);
        setSelectedId((prev) => {
          if (prev && layData.layouts.some((l: AdminLayoutRow) => l.id === prev)) {
            return prev;
          }
          return layData.layouts[0]?.id || null;
        });
      }
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredLayouts = useMemo(
    () => layouts.filter((l) => matchesAdminIndustryFilter(l.industryIds || [], industryFilter)),
    [layouts, industryFilter]
  );
  const visibleIds = filteredLayouts.map((l) => l.id);
  const allVisibleChecked =
    visibleIds.length > 0 && visibleIds.every((id) => checkedIds.includes(id));
  const toggleCheck = (id: string) =>
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleAllVisible = () =>
    setCheckedIds((prev) =>
      allVisibleChecked
        ? prev.filter((id) => !visibleIds.includes(id))
        : [...new Set([...prev, ...visibleIds])]
    );

  const activeLayout =
    filteredLayouts.find((l) => l.id === selectedId) || filteredLayouts[0] || null;

  useEffect(() => {
    if (!activeLayout) return;
    setEditName(activeLayout.name);
    setEditIndustryIds(activeLayout.industryIds || []);
    setEditRatio((activeLayout.aspectRatio as AspectRatioId) || "3:4");
    setEditSceneHint(activeLayout.sceneHint || "");
    setEditRegions(
      activeLayout.regions.map((r, i) => ({
        ...r,
        id: `adm-reg-${activeLayout.id}-${i}`,
      }))
    );
  }, [activeLayout]);

  const handleCreateNew = async () => {
    const initialIds =
      industryFilter !== "all" && industryFilter !== "universal" ? [industryFilter] : [];
    const res = await fetch("/api/admin/layouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `新构图预设 ${layouts.length + 1}`,
        industryIds: initialIds,
        aspectRatio: "3:4",
        sceneHint: "高质感商业视觉摄影，构图平衡清晰",
        regions: [
          {
            depth: "negative-space",
            content: "顶部留白区，预留大标题排版",
            x: 4,
            y: 4,
            w: 92,
            h: 24,
          },
          {
            depth: "midground",
            content: "画面核心主体",
            x: 12,
            y: 32,
            w: 76,
            h: 58,
          },
        ],
      }),
    });
    const data = await res.json();
    if (res.ok && data.id) {
      onNotify("已新建");
      await loadAll();
      setSelectedId(data.id);
    }
  };

  const handleSave = async () => {
    if (!activeLayout) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/layouts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeLayout.id,
          name: editName.trim() || activeLayout.name,
          industryIds: editIndustryIds,
          aspectRatio: editRatio,
          sceneHint: editSceneHint,
          regions: editRegions,
        }),
      });
      if (res.ok) {
        onNotify(`已保存构图预设「${editName.trim() || activeLayout.name}」`);
        await loadAll();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (layout: AdminLayoutRow) => {
    await fetch("/api/admin/layouts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: layout.id, enabled: !layout.enabled }),
    });
    onNotify(layout.enabled ? "已停用该构图预设" : "已启用该构图预设");
    await loadAll();
  };

  const handleDelete = async (layout: AdminLayoutRow) => {
    if (!window.confirm(`确定删除构图预设「${layout.name}」吗？`)) return;
    await fetch(`/api/admin/layouts?id=${layout.id}`, { method: "DELETE" });
    onNotify(`已删除构图预设「${layout.name}」`);
    await loadAll();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-teal-500" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <IndustryFilterBar
            categories={categories}
            value={industryFilter}
            onChange={setIndustryFilter}
          />
          <button
            type="button"
            onClick={handleCreateNew}
            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:from-teal-600 hover:to-sky-600"
          >
            <Plus className="h-3.5 w-3.5" />
            新建预设
          </button>
        </div>
        <BatchIndustryBar
          selectedCount={checkedIds.length}
          totalVisibleCount={visibleIds.length}
          allVisibleSelected={allVisibleChecked}
          onToggleAll={toggleAllVisible}
          onClear={() => setCheckedIds([])}
          onOpenBatch={() => setBatchModalOpen(true)}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left List */}
      <div className="space-y-3 xl:col-span-4">
        {filteredLayouts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-teal-200 bg-white py-12 text-center text-xs text-slate-400">
            当前筛选下暂无构图预设
          </div>
        ) : (
          filteredLayouts.map((l) => {
            const active = l.id === activeLayout?.id;
            return (
              <div
                key={l.id}
                onClick={() => setSelectedId(l.id)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  active
                    ? "border-teal-400 bg-gradient-to-r from-teal-50 to-sky-50/70 shadow-sm"
                    : "border-teal-100 bg-white hover:border-teal-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checkedIds.includes(l.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleCheck(l.id)}
                      className="mt-1 h-4 w-4 shrink-0 rounded accent-teal-500"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Grid3X3 className="h-3.5 w-3.5 text-teal-500" />
                        <span className="truncate text-sm font-bold text-slate-900">{l.name}</span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                        {l.sceneHint || "暂无基调说明"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      l.enabled
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {l.enabled ? "已启用" : "已停用"}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500">
                  <IndustryScopeBadges industryIds={l.industryIds || []} categories={categories} />
                  <span>
                    {l.aspectRatio} · {l.regions.length} 区域
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Right Visual Editor */}
      {activeLayout && (
        <div className="space-y-5 xl:col-span-8">
          <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">
                编辑构图预设：{activeLayout.name}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleEnabled(activeLayout)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300"
                >
                  {activeLayout.enabled ? "停用" : "启用"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(activeLayout)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  删除
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-1.5 text-xs font-semibold text-white shadow-sm hover:from-teal-600 hover:to-sky-600 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  保存预设
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  构图预设名称
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2 text-sm outline-none focus:border-teal-400 focus:bg-white"
                />
              </div>
              <IndustryScopeSelector
                categories={categories}
                value={editIndustryIds}
                onChange={setEditIndustryIds}
              />
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  默认整体画面基调 / 场景总述
                </label>
                <input
                  type="text"
                  value={editSceneHint}
                  onChange={(e) => setEditSceneHint(e.target.value)}
                  placeholder="例：高质感自然风光摄影，通透清新空气感"
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2 text-sm outline-none focus:border-teal-400 focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Visual Drag & Drop Layout Designer */}
          <div className="mx-auto max-w-lg">
            <ProLayoutCanvas
              hidePresetBar
              aspectRatio={editRatio}
              sceneSummary={editSceneHint}
              regions={editRegions}
              onChangeAspectRatio={setEditRatio}
              onChangeSceneSummary={setEditSceneHint}
              onChangeRegions={setEditRegions}
            />
          </div>
        </div>
      )}
      </div>
      {batchModalOpen && (
        <BatchIndustryModal
          resource="layouts"
          resourceLabel="构图预设"
          ids={checkedIds}
          categories={categories}
          onClose={() => setBatchModalOpen(false)}
          onSaved={async (updated) => {
            setBatchModalOpen(false);
            setCheckedIds([]);
            onNotify(`已批量更新 ${updated} 个构图预设的适用行业`);
            await loadAll();
          }}
        />
      )}
    </div>
  );
}
