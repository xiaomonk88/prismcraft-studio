"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import type { SubjectMode } from "@/types/studio";

const MODES: Array<{ id: SubjectMode; label: string; hint: string }> = [
  { id: "none", label: "不需要", hint: "纯文字生图，不显示上传入口" },
  { id: "optional", label: "可选", hint: "用户可以上传商品/人物照片，也可以不传" },
  { id: "required", label: "必须上传", hint: "不上传主体图无法生成（如商品换背景）" },
];

/** Placeholder only — mirrors DEFAULT_SUBJECT_PROMPT on the server. */
const DEFAULT_HINT =
  "留空则使用系统默认约束：保持主体的形状、比例、颜色、材质、Logo 和文字完全不变，只生成周围的场景、背景、光影和构图。";

interface Props {
  sceneId: string;
  subjectMode: SubjectMode;
  subjectPrompt: string;
  onSaved: () => void;
}

export function AdminSceneSubjectConfig({ sceneId, subjectMode, subjectPrompt, onSaved }: Props) {
  const [mode, setMode] = useState<SubjectMode>(subjectMode);
  const [prompt, setPrompt] = useState(subjectPrompt);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = mode !== subjectMode || prompt !== subjectPrompt;

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/materials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: sceneId, subjectMode: mode, subjectPrompt: prompt }),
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

  return (
    <div className="mt-4 rounded-2xl border border-sky-100 bg-[#f6fbfa] px-4 py-3">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-slate-800">主体图（用户上传商品 / 人物照片）</div>
          <div className="text-[11px] text-slate-500">
            上传后保持主体外观不变，只生成周围场景。只有在「生图模型定价」里勾选了「支持主体图」的模型才会出现在用户的模型列表里。
          </div>
        </div>
        <button
          type="button"
          onClick={save}
          disabled={!dirty || saving}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {dirty ? "保存" : "已保存"}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            title={m.hint}
            className={`rounded-xl border px-2 py-2 text-left text-xs transition ${
              mode === m.id
                ? "border-teal-400 bg-white font-semibold text-teal-800 shadow-xs"
                : "border-slate-200 bg-white/60 text-slate-500 hover:border-teal-200"
            }`}
          >
            {m.label}
            <div className="mt-0.5 text-[10px] font-normal text-slate-400">{m.hint}</div>
          </button>
        ))}
      </div>

      {mode !== "none" && (
        <label className="mt-3 block text-[11px] text-slate-600">
          主体保持约束（英文，放在提示词最前面）
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={DEFAULT_HINT}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] leading-relaxed outline-none focus:border-teal-400"
          />
        </label>
      )}
      {error && <div className="mt-2 text-xs text-rose-600">{error}</div>}
    </div>
  );
}
