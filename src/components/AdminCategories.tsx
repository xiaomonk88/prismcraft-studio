"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Loader2,
  Pencil,
  Plus,
  Power,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import type { IndustryCategory } from "@/types/studio";
import { AdminCategoryConfigModal } from "./AdminCategoryConfigModal";

export interface AdminCategoryRow extends IndustryCategory {
  sceneCount: number;
  styleCount: number;
  layoutCount: number;
  modelCount: number;
}

const ICON_OPTIONS = [
  { id: "shopping-bag", label: "购物袋（电商）" },
  { id: "trending-up", label: "增长趋势（自媒体）" },
  { id: "palette", label: "调色盘（UI/设计）" },
  { id: "compass", label: "指南针（旅游）" },
  { id: "sparkles", label: "星芒（通用/创意）" },
  { id: "utensils", label: "餐饮美食" },
  { id: "home", label: "房产家装" },
  { id: "camera", label: "摄影写真" },
  { id: "briefcase", label: "商务办公" },
  { id: "graduation-cap", label: "教育培训" },
];

interface AdminCategoriesProps {
  onNotify: (msg: string) => void;
  onCountChange?: (count: number) => void;
  onNavigateFiltered?: (
    target: "materials" | "styles" | "layouts" | "models",
    categoryId: string
  ) => void;
}

export function AdminCategories({
  onNotify,
  onCountChange,
  onNavigateFiltered,
}: AdminCategoriesProps) {
  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<AdminCategoryRow | null>(null);
  const [configCat, setConfigCat] = useState<AdminCategoryRow | null>(null);
  const [form, setForm] = useState({
    name: "",
    shortName: "",
    description: "",
    icon: "sparkles",
    sortOrder: 60,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      if (Array.isArray(data.categories)) {
        setCategories(data.categories);
        onCountChange?.(data.categories.length);
      }
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/categories")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data.categories)) {
          setCategories(data.categories);
          onCountChange?.(data.categories.length);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onCountChange]);

  const openCreate = () => {
    setEditingCat(null);
    setForm({
      name: "",
      shortName: "",
      description: "",
      icon: "sparkles",
      sortOrder: (categories.length + 1) * 10,
    });
    setModalOpen(true);
  };

  const openEdit = (cat: AdminCategoryRow) => {
    setEditingCat(cat);
    setForm({
      name: cat.name,
      shortName: cat.shortName,
      description: cat.description,
      icon: cat.icon,
      sortOrder: cat.sortOrder,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: editingCat ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingCat ? { id: editingCat.id, ...form } : form),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "保存失败");
      return;
    }
    setModalOpen(false);
    onNotify(editingCat ? "已更新行业大类" : "已新建行业大类");
    await load();
  };

  const handleToggle = async (cat: AdminCategoryRow) => {
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cat.id, enabled: !cat.enabled }),
    });
    onNotify(cat.enabled ? `已停用「${cat.name}」` : `已启用「${cat.name}」`);
    await load();
  };

  const handleDelete = async (cat: AdminCategoryRow) => {
    if (
      !window.confirm(
        `确定归档行业大类「${cat.name}」吗？归档后前台不再显示，历史作品仍保留其名称。`
      )
    ) {
      return;
    }
    await fetch(`/api/admin/categories?id=${encodeURIComponent(cat.id)}`, {
      method: "DELETE",
    });
    onNotify(`已归档「${cat.name}」`);
    await load();
  };

  const input =
    "w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-sm outline-none focus:border-teal-400";

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-teal-100 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">
              工作台顶部按行业大类切换；场景、风格、构图与模型均在各自列表设置适用行业（通用 / 单选 / 多选）
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            新建行业大类
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-teal-500" />
          </div>
        ) : categories.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">暂无行业大类</div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  cat.enabled
                    ? "border-teal-100 bg-[#f9fdfc]"
                    : "border-slate-200 bg-slate-50 opacity-65"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">{cat.name}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          {cat.shortName}
                        </span>
                        {!cat.enabled && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            已停用
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                        {cat.description || "暂无说明"}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      #{cat.sortOrder}
                    </span>
                  </div>

                  {/* Resource counts matching this industry (inclusive of universal items) */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(
                      [
                        { key: "materials", label: "场景", count: cat.sceneCount },
                        { key: "styles", label: "风格", count: cat.styleCount },
                        { key: "layouts", label: "构图", count: cat.layoutCount },
                        { key: "models", label: "模型", count: cat.modelCount },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => onNavigateFiltered?.(item.key, cat.id)}
                        title={`查看适用于「${cat.name}」的${item.label}`}
                        className="rounded-lg border border-teal-100 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-teal-300 hover:text-teal-700"
                      >
                        {item.label} <span className="font-mono font-bold text-teal-700">{item.count}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-teal-100/70 pt-3">
                  <button
                    type="button"
                    onClick={() => setConfigCat(cat)}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    画幅与默认项
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      title="编辑"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-teal-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggle(cat)}
                      title={cat.enabled ? "停用" : "启用"}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-amber-600"
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat)}
                      title="归档"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-teal-100 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingCat ? "编辑行业大类" : "新建行业大类"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">类目名称</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="如：电商视觉"
                  className={input}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">简称</label>
                  <input
                    value={form.shortName}
                    onChange={(e) => setForm((f) => ({ ...f, shortName: e.target.value }))}
                    placeholder="如：电商"
                    className={input}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">排序（越小越靠前）</label>
                  <input
                    type="number"
                    value={form.sortOrder}
                    onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 10 }))}
                    className={input}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">图标</label>
                <select
                  value={form.icon}
                  onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
                  className={input}
                >
                  {ICON_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">简介</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="简短描述适用场景"
                  className={input}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-2 text-xs font-semibold text-white"
                >
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {configCat && (
        <AdminCategoryConfigModal
          category={configCat}
          onClose={() => setConfigCat(null)}
          onSaved={() => {
            setConfigCat(null);
            onNotify(`已保存「${configCat.name}」的默认参数`);
            load();
          }}
        />
      )}
    </div>
  );
}
