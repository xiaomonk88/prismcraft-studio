"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import type { AspectRatioId, QualityLevel } from "@/types/studio";
import { ASPECT_RATIOS, QUALITY_LEVELS } from "@/lib/styles";
import { EMPTY_CATEGORY_CONFIG, type CategoryConfig } from "@/lib/category-config";

interface Option {
  id: string;
  label: string;
  hint?: string;
}

interface Props {
  category: { id: string; name: string; config?: CategoryConfig };
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Multi-select where "nothing selected" means "all allowed". Shows a clear hint for that,
 * because an empty allow-list is the default for new categories.
 */
function AllowList({
  title,
  options,
  selected,
  onChange,
}: {
  title: string;
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const allMode = selected.length === 0;
  const toggle = (id: string) => {
    if (allMode) {
      // Switching from "all" to an explicit list: start with everything except the clicked one
      onChange(options.map((o) => o.id).filter((x) => x !== id));
      return;
    }
    // Ignore ids of items that were disabled/removed since the list was saved
    const current = selected.filter((x) => options.some((o) => o.id === x));
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    // Selecting every option is the same as "all"; store it as [] so new items are included later
    onChange(next.length === options.length ? [] : next);
  };
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">{title}</span>
        {allMode ? (
          <span className="text-[11px] text-emerald-600">全部可用（含以后新增的）</span>
        ) : (
          <button type="button" onClick={() => onChange([])} className="text-[11px] text-teal-600 hover:underline">
            恢复为全部可用
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = allMode || selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => toggle(o.id)}
              title={o.hint}
              className={`rounded-lg border px-2.5 py-1.5 text-xs transition ${
                on
                  ? "border-teal-400 bg-teal-50 font-medium text-teal-800"
                  : "border-slate-200 bg-white text-slate-400 line-through"
              }`}
            >
              {o.label}
            </button>
          );
        })}
        {options.length === 0 && <span className="text-xs text-slate-400">暂无可选项</span>}
      </div>
    </div>
  );
}

export function AdminCategoryConfigModal({ category, onClose, onSaved }: Props) {
  const [cfg, setCfg] = useState<CategoryConfig>({ ...EMPTY_CATEGORY_CONFIG, ...category.config });
  const [styles, setStyles] = useState<Option[]>([]);
  const [models, setModels] = useState<Option[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/admin/styles").then((r) => r.json()), fetch("/api/admin/models").then((r) => r.json())])
      .then(([st, md]) => {
        setStyles(
          (st.styles || [])
            .filter((s: { enabled: boolean }) => s.enabled)
            .map((s: { id: string; name: string; description: string }) => ({ id: s.id, label: s.name, hint: s.description }))
        );
        setModels(
          (md.models || [])
            .filter((m: { enabled: boolean }) => m.enabled)
            .map((m: { id: string; displayName: string; modelId: string }) => ({
              id: m.id,
              label: m.displayName,
              hint: m.modelId,
            }))
        );
      })
      .catch(() => setError("加载风格与模型列表失败"))
      .finally(() => setLoading(false));
  }, []);

  const ratioOptions: Option[] = ASPECT_RATIOS.map((r) => ({ id: r.id, label: r.label, hint: r.hint }));
  const effective = (list: string[], all: Option[]) => (list.length === 0 ? all : all.filter((o) => list.includes(o.id)));
  const effStyles = effective(cfg.allowedStyleIds, styles);
  const effModels = effective(cfg.allowedModelIds, models);
  const effRatios = effective(cfg.allowedRatios, ratioOptions);

  const handleSave = async () => {
    setError(null);
    if (effStyles.length === 0 && styles.length > 0) return setError("至少保留 1 个可用风格");
    if (effModels.length === 0 && models.length > 0) return setError("至少保留 1 个可用模型");
    if (effRatios.length === 0) return setError("至少保留 1 个可用画幅");

    // Drop defaults that are no longer allowed
    const clean: CategoryConfig = {
      ...cfg,
      defaultStyleId: effStyles.some((o) => o.id === cfg.defaultStyleId) ? cfg.defaultStyleId : "",
      defaultModelId: effModels.some((o) => o.id === cfg.defaultModelId) ? cfg.defaultModelId : "",
      defaultRatio: effRatios.some((o) => o.id === cfg.defaultRatio) ? cfg.defaultRatio : "",
    };
    setSaving(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: category.id, config: clean }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "保存失败");
      onSaved();
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setSaving(false);
    }
  };

  const select =
    "w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-xs outline-none focus:border-teal-400";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-3xl border border-teal-100 bg-white p-7 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">类目参数配置：{category.name}</h3>
            <p className="mt-1 text-xs text-slate-500">
              控制用户在该类目下能选哪些风格、画幅和模型，以及默认选中项。点击标签可取消/恢复。
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-teal-500" />
          </div>
        ) : (
          <>
            <AllowList
              title="可用视觉风格"
              options={styles}
              selected={cfg.allowedStyleIds}
              onChange={(v) => setCfg({ ...cfg, allowedStyleIds: v })}
            />
            <AllowList
              title="可用画幅"
              options={ratioOptions}
              selected={cfg.allowedRatios}
              onChange={(v) => setCfg({ ...cfg, allowedRatios: v as AspectRatioId[] })}
            />
            <AllowList
              title="可用生图模型"
              options={models}
              selected={cfg.allowedModelIds}
              onChange={(v) => setCfg({ ...cfg, allowedModelIds: v })}
            />

            <div className="rounded-2xl border border-slate-100 bg-[#f8fcfb] p-4">
              <div className="mb-3 text-xs font-semibold text-slate-700">默认选中项</div>
              <p className="mb-3 text-[11px] text-slate-500">
                切换到该类目时自动选中。场景自身设置的默认画幅/风格优先，场景未设置或不在可用范围内时才使用这里的默认值。
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[11px] text-slate-600">
                  默认风格
                  <select
                    value={cfg.defaultStyleId}
                    onChange={(e) => setCfg({ ...cfg, defaultStyleId: e.target.value })}
                    className={select}
                  >
                    <option value="">不指定</option>
                    {effStyles.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  默认画幅
                  <select
                    value={cfg.defaultRatio}
                    onChange={(e) => setCfg({ ...cfg, defaultRatio: e.target.value as AspectRatioId | "" })}
                    className={select}
                  >
                    <option value="">不指定</option>
                    {effRatios.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}（{o.hint}）
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  默认模型
                  <select
                    value={cfg.defaultModelId}
                    onChange={(e) => setCfg({ ...cfg, defaultModelId: e.target.value })}
                    className={select}
                  >
                    <option value="">不指定</option>
                    {effModels.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[11px] text-slate-600">
                  默认清晰度
                  <select
                    value={cfg.defaultQuality}
                    onChange={(e) => setCfg({ ...cfg, defaultQuality: e.target.value as QualityLevel | "" })}
                    className={select}
                  >
                    <option value="">不指定</option>
                    {QUALITY_LEVELS.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm text-slate-500 hover:bg-slate-100">
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-6 py-2.5 text-sm font-semibold text-white shadow-md disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            保存配置
          </button>
        </div>
      </div>
    </div>
  );
}
