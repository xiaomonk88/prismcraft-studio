"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, Pencil, Plus, Power, Trash2, X } from "lucide-react";
import {
  BatchIndustryBar,
  BatchIndustryModal,
  IndustryFilterBar,
  IndustryScopeBadges,
  IndustryScopeSelector,
  matchesAdminIndustryFilter,
  type SimpleCategory,
} from "./IndustryScopeSelector";

interface StyleRow {
  id: string;
  name: string;
  description: string;
  promptSuffix: string;
  industryIds: string[];
  enabled: boolean;
  sortOrder: number;
}

const EMPTY = {
  name: "",
  description: "",
  promptSuffix: "",
  industryIds: [] as string[],
  sortOrder: 100,
};

export function AdminStyles({
  onNotify,
  initialIndustryFilter = "all",
}: {
  onNotify: (msg: string) => void;
  initialIndustryFilter?: string;
}) {
  const [styles, setStyles] = useState<StyleRow[]>([]);
  const [categories, setCategories] = useState<SimpleCategory[]>([]);
  const [industryFilter, setIndustryFilter] = useState(initialIndustryFilter);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<StyleRow | "new" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [stRes, catRes] = await Promise.all([
      fetch("/api/admin/styles"),
      fetch("/api/admin/categories"),
    ]);
    const [stData, catData] = await Promise.all([stRes.json(), catRes.json()]);
    setStyles(stData.styles || []);
    setCategories(catData.categories || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/admin/styles").then((r) => r.json()),
      fetch("/api/admin/categories").then((r) => r.json()),
    ])
      .then(([stData, catData]) => {
        if (cancelled) return;
        setStyles(stData.styles || []);
        setCategories(catData.categories || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredStyles = useMemo(
    () => styles.filter((st) => matchesAdminIndustryFilter(st.industryIds || [], industryFilter)),
    [styles, industryFilter]
  );
  const selectableIds = useMemo(
    () => filteredStyles.filter((st) => st.id !== "none").map((st) => st.id),
    [filteredStyles]
  );
  const allVisibleChecked =
    selectableIds.length > 0 && selectableIds.every((id) => checkedIds.includes(id));
  const toggleCheck = (id: string) =>
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleAllVisible = () =>
    setCheckedIds((prev) =>
      allVisibleChecked
        ? prev.filter((id) => !selectableIds.includes(id))
        : [...new Set([...prev, ...selectableIds])]
    );

  const openEdit = (st: StyleRow | "new") => {
    setError(null);
    setEditing(st);
    setForm(
      st === "new"
        ? {
            ...EMPTY,
            industryIds:
              industryFilter !== "all" && industryFilter !== "universal" ? [industryFilter] : [],
          }
        : {
            name: st.name,
            description: st.description,
            promptSuffix: st.promptSuffix,
            industryIds: st.industryIds || [],
            sortOrder: st.sortOrder,
          }
    );
  };

  const send = async (method: string, body?: object, query = "") => {
    const res = await fetch(`/api/admin/styles${query}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "操作失败");
    return data;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editing === "new") await send("POST", form);
      else if (editing) await send("PATCH", { id: editing.id, ...form });
      onNotify(editing === "new" ? "已新增视觉风格" : "已更新视觉风格");
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (st: StyleRow) => {
    try {
      await send("PATCH", { id: st.id, enabled: !st.enabled });
      onNotify(st.enabled ? `已下架「${st.name}」` : `已上架「${st.name}」`);
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "操作失败");
    }
  };

  const handleDelete = async (st: StyleRow) => {
    if (!window.confirm(`确定删除风格「${st.name}」吗？已生成的作品不受影响。`)) return;
    try {
      await send("DELETE", undefined, `?id=${encodeURIComponent(st.id)}`);
      onNotify(`已删除「${st.name}」`);
      await load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "删除失败");
    }
  };

  const input =
    "w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 text-sm outline-none focus:border-teal-400";

  return (
    <div className="rounded-3xl border border-teal-100 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-teal-50 px-6 py-4">
        <IndustryFilterBar
          categories={categories}
          value={industryFilter}
          onChange={setIndustryFilter}
        />
        <button
          onClick={() => openEdit("new")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          新增风格
        </button>
      </div>
      <BatchIndustryBar
        selectedCount={checkedIds.length}
        totalVisibleCount={selectableIds.length}
        allVisibleSelected={allVisibleChecked}
        onToggleAll={toggleAllVisible}
        onClear={() => setCheckedIds([])}
        onOpenBatch={() => setBatchModalOpen(true)}
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-teal-500" />
        </div>
      ) : (
        <table className="w-full text-left text-sm">
          <thead className="border-b border-teal-100 bg-[#f7fbfa] text-xs font-semibold text-slate-500">
            <tr>
              <th className="w-10 px-4 py-3"></th>
              <th className="px-4 py-3">名称</th>
              <th className="px-6 py-3">适用行业</th>
              <th className="px-6 py-3">英文提示词</th>
              <th className="px-6 py-3">排序</th>
              <th className="px-6 py-3">状态</th>
              <th className="px-6 py-3 text-right">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredStyles.map((st) => (
              <tr key={st.id} className="hover:bg-[#f9fdfc]">
                <td className="px-4 py-3">
                  {st.id !== "none" && (
                    <input
                      type="checkbox"
                      checked={checkedIds.includes(st.id)}
                      onChange={() => toggleCheck(st.id)}
                      className="h-4 w-4 rounded accent-teal-500"
                    />
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{st.name}</div>
                  <div className="text-xs text-slate-500">{st.description}</div>
                </td>
                <td className="px-6 py-3">
                  <IndustryScopeBadges industryIds={st.industryIds || []} categories={categories} />
                </td>
                <td className="max-w-md px-6 py-3">
                  <div className="line-clamp-2 font-mono text-[11px] text-slate-500">
                    {st.promptSuffix || <span className="text-slate-400">（不追加任何风格词）</span>}
                  </div>
                </td>
                <td className="px-6 py-3 font-mono text-xs text-slate-500">{st.sortOrder}</td>
                <td className="px-6 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      st.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {st.enabled ? "已上架" : "已下架"}
                  </span>
                </td>
                <td className="px-6 py-3 text-right">
                  <div className="inline-flex gap-1">
                    <button onClick={() => openEdit(st)} title="编辑" className="rounded-lg p-2 text-slate-400 hover:bg-teal-50 hover:text-teal-700">
                      <Pencil className="h-4 w-4" />
                    </button>
                    {st.id !== "none" && (
                      <>
                        <button
                          onClick={() => handleToggle(st)}
                          title={st.enabled ? "下架" : "上架"}
                          className="rounded-lg p-2 text-slate-400 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Power className="h-4 w-4" />
                        </button>
                        <button onClick={() => handleDelete(st)} title="删除" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filteredStyles.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-xs text-slate-400">
                  当前筛选下暂无视觉风格
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <form onSubmit={handleSave} className="w-full max-w-lg space-y-4 rounded-3xl border border-teal-100 bg-white p-7 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{editing === "new" ? "新增视觉风格" : "编辑视觉风格"}</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <label className="col-span-2 text-xs font-semibold text-slate-600">
                名称
                <input required maxLength={20} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                排序
                <input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })} className={`${input} font-mono`} />
              </label>
            </div>
            <IndustryScopeSelector
              categories={categories}
              value={editing !== "new" && editing.id === "none" ? [] : form.industryIds}
              onChange={(next) => setForm({ ...form, industryIds: next })}
              disabled={editing !== "new" && editing.id === "none"}
              hint={
                editing !== "new" && editing.id === "none"
                  ? "「无额外风格」固定为全部行业通用"
                  : undefined
              }
            />
            <label className="block text-xs font-semibold text-slate-600">
              简介（鼠标悬停时显示）
              <input maxLength={60} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={input} />
            </label>
            {!(editing !== "new" && editing.id === "none") && (
              <label className="block text-xs font-semibold text-slate-600">
                英文提示词
                <textarea
                  required
                  rows={4}
                  maxLength={600}
                  value={form.promptSuffix}
                  onChange={(e) => setForm({ ...form, promptSuffix: e.target.value })}
                  placeholder="例：commercial studio photography, soft diffused lighting, ultra sharp focus"
                  className={`${input} font-mono text-xs`}
                />
              </label>
            )}
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {error}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl px-4 py-2.5 text-sm text-slate-500 hover:bg-slate-100">
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </button>
            </div>
          </form>
        </div>
      )}
      {batchModalOpen && (
        <BatchIndustryModal
          resource="styles"
          resourceLabel="风格"
          ids={checkedIds}
          categories={categories}
          onClose={() => setBatchModalOpen(false)}
          onSaved={async (updated) => {
            setBatchModalOpen(false);
            setCheckedIds([]);
            onNotify(`已批量更新 ${updated} 个风格的适用行业`);
            await load();
          }}
        />
      )}
    </div>
  );
}
