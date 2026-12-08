"use client";

import React, { useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import type { AspectRatioId, QualityLevel } from "@/types/studio";
import {
  QUALITY_ORDER,
  RATIO_ORDER,
  sizeToRatioLabel,
  type ModelParamConfig,
} from "@/lib/model-config";
import { IndustryScopeSelector, type SimpleCategory } from "./IndustryScopeSelector";

export interface AdminModelRow {
  id: string;
  displayName: string;
  modelId: string;
  priceStandard: number;
  priceHd: number;
  priceUltra: number;
  paramConfig: ModelParamConfig;
  industryIds?: string[];
}

const TIER_LABEL: Record<QualityLevel, string> = {
  standard: "标准",
  hd: "高清 HD",
  ultra: "超清精细",
};

const PRICE_KEY: Record<QualityLevel, "priceStandard" | "priceHd" | "priceUltra"> = {
  standard: "priceStandard",
  hd: "priceHd",
  ultra: "priceUltra",
};

interface Props {
  model: AdminModelRow;
  categories: SimpleCategory[];
  onClose: () => void;
  onSaved: () => void;
}

export function AdminModelEditModal({ model, categories, onClose, onSaved }: Props) {
  const [displayName, setDisplayName] = useState(model.displayName);
  const [industryIds, setIndustryIds] = useState<string[]>(model.industryIds || []);
  const [prices, setPrices] = useState({
    priceStandard: model.priceStandard,
    priceHd: model.priceHd,
    priceUltra: model.priceUltra,
  });
  const [config, setConfig] = useState<ModelParamConfig>(() => structuredClone(model.paramConfig));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const enabledTiers = QUALITY_ORDER.filter((q) => config.tiers[q].enabled);

  // Warn when two enabled tiers send identical upstream params (users would pay more for the same output)
  const duplicateWarning = (() => {
    const seen = new Map<string, QualityLevel>();
    for (const q of enabledTiers) {
      const key = config.tiers[q].quality;
      const prev = seen.get(key);
      if (prev) return `「${TIER_LABEL[prev]}」与「${TIER_LABEL[q]}」参数相同，请修改或关闭一档`;
      seen.set(key, q);
    }
    return null;
  })();

  const setTier = (q: QualityLevel, patch: Partial<{ enabled: boolean; quality: string }>) =>
    setConfig((prev) => ({ ...prev, tiers: { ...prev.tiers, [q]: { ...prev.tiers[q], ...patch } } }));

  const setSize = (r: AspectRatioId, value: string) =>
    setConfig((prev) => ({ ...prev, sizes: { ...prev.sizes, [r]: value } }));

  const handleSave = async () => {
    setError(null);
    if (enabledTiers.length === 0) {
      setError("至少需要开启一个清晰度档位");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/models", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: model.id,
          displayName,
          ...prices,
          paramConfig: config,
          industryIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "保存失败");
        return;
      }
      onSaved();
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setSaving(false);
    }
  };

  const input =
    "w-full rounded-lg border border-slate-200 bg-[#f8fcfb] px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-teal-400 focus:bg-white";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-teal-100 bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">编辑模型定价与参数</h2>
            <p className="mt-1 font-mono text-xs text-sky-700">{model.modelId}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">前端展示名称</label>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={input} />
          </div>

          <IndustryScopeSelector
            categories={categories}
            value={industryIds}
            onChange={setIndustryIds}
          />

          <label className="flex items-start gap-2.5 rounded-xl border border-sky-100 bg-[#f6fbfa] p-3">
            <input
              type="checkbox"
              checked={config.supportsEdit}
              onChange={(e) => setConfig((prev) => ({ ...prev, supportsEdit: e.target.checked }))}
              className="mt-0.5 h-4 w-4 accent-teal-500"
            />
            <span>
              <span className="font-semibold text-slate-700">支持主体图（/v1/images/edits）</span>
              <span className="mt-0.5 block text-[11px] text-slate-500">
                需上游支持该接口，否则任务会失败退款
              </span>
            </span>
          </label>

          <div>
            <div className="mb-2 font-semibold text-slate-700">清晰度档位</div>
            <p className="mb-3 text-[11px] leading-relaxed text-slate-500">
              每个档位对应发送给上游的 <code className="font-mono">quality</code> 参数（留空则不发送）。关闭的档位不会在前台显示。
            </p>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full">
                <thead className="bg-[#f7fbfa] text-[11px] text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">档位</th>
                    <th className="px-3 py-2 text-left">开启</th>
                    <th className="px-3 py-2 text-left">上游 quality 参数</th>
                    <th className="px-3 py-2 text-left">单张积分</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {QUALITY_ORDER.map((q) => (
                    <tr key={q} className={config.tiers[q].enabled ? "" : "opacity-50"}>
                      <td className="px-3 py-2 font-medium text-slate-700">{TIER_LABEL[q]}</td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={config.tiers[q].enabled}
                          onChange={(e) => setTier(q, { enabled: e.target.checked })}
                          className="h-4 w-4 accent-teal-500"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          value={config.tiers[q].quality}
                          onChange={(e) => setTier(q, { quality: e.target.value })}
                          placeholder="不发送"
                          className={`${input} font-mono`}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={0}
                          value={prices[PRICE_KEY[q]]}
                          onChange={(e) =>
                            setPrices((p) => ({ ...p, [PRICE_KEY[q]]: Math.max(0, Number(e.target.value) || 0) }))
                          }
                          className={`${input} font-mono`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {duplicateWarning && (
              <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {duplicateWarning}
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 font-semibold text-slate-700">画幅对应的上游尺寸（size）</div>
            <p className="mb-3 text-[11px] leading-relaxed text-slate-500">
              格式如 <code className="font-mono">1024x1536</code>，留空不发送
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              {RATIO_ORDER.map((r) => {
                const actual = sizeToRatioLabel(config.sizes[r]);
                return (
                  <div key={r}>
                    <label className="mb-1 block font-mono text-[11px] text-slate-600">{r}</label>
                    <input
                      value={config.sizes[r]}
                      onChange={(e) => setSize(r, e.target.value)}
                      placeholder="不发送"
                      className={`${input} font-mono`}
                    />
                    {actual && actual !== r && (
                      <div className="mt-0.5 text-[10px] text-amber-600">实际 {actual}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-rose-700">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 font-medium text-slate-600 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-2 font-semibold text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
