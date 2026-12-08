"use client";

import React, { useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowDown, ArrowUp, Loader2, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import type { IndustryField, IndustryFieldOption } from "@/types/studio";
import { renderTemplate } from "@/lib/prompt-compiler";
import { templateKeys } from "@/lib/scene";

interface Props {
  scene: {
    id: string;
    name: string;
    fields: IndustryField[];
    promptTemplate: string;
    usesDefaultForm: boolean;
  };
  onSaved: () => void;
}

const TYPE_LABEL: Record<IndustryField["type"], string> = {
  text: "单行文本",
  textarea: "多行文本",
  select: "下拉选择",
};

let keySeq = 0;
function nextKey(existing: IndustryField[]): string {
  let k = "";
  do {
    keySeq++;
    k = `field${existing.length + keySeq}`;
  } while (existing.some((f) => f.key === k));
  return k;
}

/** An option's effective prompt value (empty value = use the label), also used as its identity for defaults. */
const optionId = (o: IndustryFieldOption) => o.value || o.label;

const input =
  "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-teal-400";

/**
 * Admin editor for a scene's user-facing form and its prompt template.
 * Select options have a Chinese label (what users see) and an English prompt fragment
 * (what goes into the prompt; never sent to the browser of normal users).
 */
export function AdminSceneTemplateEditor({ scene, onSaved }: Props) {
  const [fields, setFields] = useState<IndustryField[]>(() => structuredClone(scene.fields));
  const [template, setTemplate] = useState(scene.promptTemplate);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const templateRef = useRef<HTMLTextAreaElement | null>(null);

  const update = (next: IndustryField[]) => {
    setFields(next);
    setDirty(true);
  };
  const patchField = (idx: number, patch: Partial<IndustryField>) =>
    update(fields.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= fields.length) return;
    const next = [...fields];
    [next[idx], next[j]] = [next[j], next[idx]];
    update(next);
  };
  const patchOption = (fi: number, oi: number, patch: Partial<IndustryFieldOption>) => {
    const f = fields[fi];
    const old = f.options?.[oi];
    const options = (f.options || []).map((o, i) => (i === oi ? { ...o, ...patch } : o));
    // Keep the default pointing at the same option when its text is edited
    const wasDefault = old && optionId(old) === f.defaultValue;
    patchField(fi, { options, ...(wasDefault ? { defaultValue: optionId(options[oi]) } : {}) });
  };

  const insertPlaceholder = (key: string) => {
    const el = templateRef.current;
    const token = `{{${key}}}`;
    if (!el) {
      setTemplate((t) => t + token);
    } else {
      const start = el.selectionStart ?? template.length;
      const end = el.selectionEnd ?? template.length;
      const next = template.slice(0, start) + token + template.slice(end);
      setTemplate(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      });
    }
    setDirty(true);
  };

  const keys = useMemo(() => templateKeys(template), [template]);
  const unknownKeys = keys.filter((k) => !fields.some((f) => f.key === k));
  const unusedFields = fields.filter((f) => !keys.includes(f.key));

  const preview = useMemo(() => {
    const sample: Record<string, string> = {};
    for (const f of fields) {
      sample[f.key] = f.defaultValue?.trim() || `【${f.label || f.key}】`;
    }
    return renderTemplate(template, fields, sample);
  }, [fields, template]);

  const save = async (body: { fields: IndustryField[]; promptTemplate: string }, okMsg?: string) => {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/materials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: scene.id, ...body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "保存失败");
        return;
      }
      setDirty(false);
      if (okMsg) setError(null);
      onSaved();
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => {
    if (!template.trim()) {
      setError("提示词模板不能为空");
      return;
    }
    if (unknownKeys.length > 0) {
      setError(`模板里的 ${unknownKeys.map((k) => `{{${k}}}`).join("、")} 没有对应的表单字段，请修改后再保存`);
      return;
    }
    void save({ fields, promptTemplate: template });
  };

  const handleReset = () => {
    if (!window.confirm("恢复为系统默认的通用表单（主体描述 + 补充细节）？当前自定义的字段和模板会被清除。")) return;
    void save({ fields: [], promptTemplate: "" });
  };

  return (
    <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-xs">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold text-slate-900">用户表单与提示词模板</h3>
        <div className="flex items-center gap-2">
          {!scene.usesDefaultForm && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复默认表单
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirty}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {dirty ? "保存表单与模板" : "已保存"}
          </button>
        </div>
      </div>
      <p className="mb-5 text-xs text-slate-500">
        用户在普通模式下看到的就是这里的表单。生成时，服务器把用户填写的内容代入下方模板的 <code className="font-mono">{"{{字段标识}}"}</code> 位置，再拼上风格和素材库规范。
        {scene.usesDefaultForm && (
          <span className="ml-1 font-medium text-amber-600">该场景目前使用系统默认表单，修改后保存即变为自定义表单。</span>
        )}
      </p>

      {/* ---------- Fields ---------- */}
      <div className="space-y-3">
        {fields.map((f, idx) => (
          <div key={idx} className="rounded-2xl border border-slate-200 bg-[#f8fcfb] p-3">
            <div className="grid grid-cols-12 items-end gap-2">
              <label className="col-span-3 text-[11px] text-slate-500">
                显示名称
                <input value={f.label} onChange={(e) => patchField(idx, { label: e.target.value })} className={input} />
              </label>
              <label className="col-span-3 text-[11px] text-slate-500">
                字段标识（英文）
                <input
                  value={f.key}
                  onChange={(e) => {
                    const newKey = e.target.value.replace(/[^a-zA-Z0-9_]/g, "");
                    // Keep the template in sync when a key is renamed
                    setTemplate((t) => t.split(`{{${f.key}}}`).join(`{{${newKey}}}`));
                    patchField(idx, { key: newKey });
                  }}
                  className={`${input} font-mono`}
                />
              </label>
              <label className="col-span-2 text-[11px] text-slate-500">
                类型
                <select
                  value={f.type}
                  onChange={(e) => {
                    const type = e.target.value as IndustryField["type"];
                    patchField(idx, {
                      type,
                      options: type === "select" ? f.options?.length ? f.options : [{ label: "选项一", value: "" }] : undefined,
                      defaultValue: type === "select" ? undefined : f.type === "select" ? "" : f.defaultValue,
                    });
                  }}
                  className={input}
                >
                  {Object.entries(TYPE_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label className="col-span-1 flex flex-col items-center text-[11px] text-slate-500">
                必填
                <input
                  type="checkbox"
                  checked={Boolean(f.required)}
                  onChange={(e) => patchField(idx, { required: e.target.checked })}
                  className="mt-1.5 h-4 w-4 accent-teal-500"
                />
              </label>
              <div className="col-span-3 flex justify-end gap-1">
                <button type="button" title="上移" onClick={() => move(idx, -1)} className="rounded p-1.5 text-slate-400 hover:bg-white">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" title="下移" onClick={() => move(idx, 1)} className="rounded p-1.5 text-slate-400 hover:bg-white">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="插入到模板"
                  onClick={() => insertPlaceholder(f.key)}
                  className="rounded px-2 py-1 font-mono text-[11px] text-teal-600 hover:bg-white"
                >
                  {`{{${f.key}}}`}
                </button>
                <button
                  type="button"
                  title="删除字段"
                  onClick={() => update(fields.filter((_, i) => i !== idx))}
                  className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {f.type === "select" ? (
              <div className="mt-2.5 space-y-1.5">
                <div className="grid grid-cols-12 gap-2 text-[10px] text-slate-400">
                  <span className="col-span-1 text-center">默认</span>
                  <span className="col-span-4">用户看到的选项名称（中文）</span>
                  <span className="col-span-6">写入提示词的内容（建议英文，留空则用选项名称）</span>
                </div>
                {(f.options || []).map((o, oi) => (
                  <div key={oi} className="grid grid-cols-12 items-center gap-2">
                    <input
                      type="radio"
                      name={`default-${idx}`}
                      checked={
                        f.defaultValue === optionId(o) ||
                        (oi === 0 && !(f.options || []).some((x) => optionId(x) === f.defaultValue))
                      }
                      onChange={() => patchField(idx, { defaultValue: optionId(o) })}
                      className="col-span-1 h-3.5 w-3.5 justify-self-center accent-teal-500"
                    />
                    <input value={o.label} onChange={(e) => patchOption(idx, oi, { label: e.target.value })} className={`col-span-4 ${input}`} />
                    <input
                      value={o.value}
                      onChange={(e) => patchOption(idx, oi, { value: e.target.value })}
                      placeholder={o.label}
                      className={`col-span-6 ${input} font-mono`}
                    />
                    <button
                      type="button"
                      onClick={() => patchField(idx, { options: (f.options || []).filter((_, i) => i !== oi) })}
                      className="col-span-1 justify-self-center rounded p-1 text-slate-400 hover:text-rose-500"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    patchField(idx, { options: [...(f.options || []), { label: `选项${(f.options?.length || 0) + 1}`, value: "" }] })
                  }
                  className="ml-[8.33%] text-[11px] font-medium text-teal-600 hover:underline"
                >
                  + 添加选项
                </button>
              </div>
            ) : (
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-500">
                  输入提示（灰色占位文字）
                  <input value={f.placeholder || ""} onChange={(e) => patchField(idx, { placeholder: e.target.value })} className={input} />
                </label>
                <label className="text-[11px] text-slate-500">
                  默认值（用户不填时使用）
                  <input value={f.defaultValue || ""} onChange={(e) => patchField(idx, { defaultValue: e.target.value })} className={input} />
                </label>
              </div>
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={() => update([...fields, { key: nextKey(fields), label: "新字段", type: "text", required: false }])}
          className="inline-flex items-center gap-1 rounded-xl border border-dashed border-teal-300 px-3 py-2 text-xs font-medium text-teal-700 hover:bg-teal-50"
        >
          <Plus className="h-3.5 w-3.5" />
          添加字段
        </button>
      </div>

      {/* ---------- Template ---------- */}
      <div className="mt-6">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">提示词模板</span>
          <div className="flex flex-wrap gap-1">
            {fields.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => insertPlaceholder(f.key)}
                className="rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] text-teal-700 hover:bg-teal-100"
              >
                + {f.label}
              </button>
            ))}
          </div>
        </div>
        <textarea
          ref={templateRef}
          rows={4}
          value={template}
          onChange={(e) => {
            setTemplate(e.target.value);
            setDirty(true);
          }}
          className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 font-mono text-xs leading-relaxed outline-none focus:border-teal-400 focus:bg-white"
        />
        {unknownKeys.length > 0 && (
          <div className="mt-1.5 text-[11px] text-rose-600">
            模板引用了不存在的字段：{unknownKeys.map((k) => `{{${k}}}`).join("、")}
          </div>
        )}
        {unusedFields.length > 0 && (
          <div className="mt-1.5 text-[11px] text-amber-600">
            这些字段没有出现在模板中，用户填了也不会生效：{unusedFields.map((f) => f.label).join("、")}
          </div>
        )}
      </div>

      <div className="mt-4">
        <div className="mb-1.5 text-xs font-semibold text-slate-700">预览（用默认值代入，未设默认值的显示为【字段名】）</div>
        <div className="rounded-xl border border-slate-200 bg-[#f4f9f8] p-3 font-mono text-[11px] leading-relaxed text-slate-600">
          {preview || "（空）"}
        </div>
        <p className="mt-1 text-[11px] text-slate-400">实际生成时还会在末尾追加所选视觉风格、素材库风格规范和负向提示词。</p>
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
