import type { IndustryField } from "@/types/studio";

/** Form shown for scenes that the admin hasn't given a dedicated form yet. */
export function defaultSceneFields(sceneName: string, promptHint?: string): IndustryField[] {
  return [
    {
      key: "subject",
      label: "画面核心主题 / 内容要求",
      type: "textarea",
      placeholder: promptHint || `输入你要生成的「${sceneName}」具体内容与需求...`,
      required: true,
    },
    {
      key: "extra",
      label: "补充细节（可选）",
      type: "text",
      placeholder: "例：色调更清新、留白区域清晰、不要多余杂物",
    },
  ];
}

export function defaultSceneTemplate(sceneName: string): string {
  return `Create a commercial visual for "${sceneName}": {{subject}}. {{extra}}`;
}

export function parseSceneFields(
  fieldsJson: string | null | undefined,
  sceneName: string,
  promptHint?: string
): IndustryField[] {
  if (fieldsJson) {
    try {
      const parsed = JSON.parse(fieldsJson);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as IndustryField[];
    } catch {
      // fall through to default form
    }
  }
  return defaultSceneFields(sceneName, promptHint);
}

/**
 * Public (client-facing) version of a field: select option values are replaced by their
 * labels so the English prompt fragments behind each option never leave the server.
 */
export function toPublicField(field: IndustryField): IndustryField {
  if (field.type !== "select" || !field.options) return field;
  const defaultOpt = field.options.find((o) => o.value === field.defaultValue);
  return {
    ...field,
    defaultValue: defaultOpt ? defaultOpt.label : field.defaultValue,
    options: field.options.map((o) => ({ label: o.label, value: o.label })),
  };
}

const FIELD_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_]{0,30}$/;
const FIELD_TYPES = ["text", "textarea", "select"] as const;

/**
 * Validate and normalize a scene form definition coming from the admin editor.
 * Returns the cleaned fields or a human readable error.
 */
export function sanitizeSceneFields(
  input: unknown
): { ok: true; fields: IndustryField[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) return { ok: false, error: "表单字段格式错误" };
  if (input.length > 20) return { ok: false, error: "每个场景最多 20 个字段" };

  const seen = new Set<string>();
  const fields: IndustryField[] = [];

  for (let i = 0; i < input.length; i++) {
    const f = (input[i] || {}) as Partial<IndustryField>;
    const n = i + 1;
    const key = String(f.key || "").trim();
    const label = String(f.label || "").trim().slice(0, 40);
    const type = FIELD_TYPES.includes(f.type as (typeof FIELD_TYPES)[number])
      ? (f.type as IndustryField["type"])
      : "text";

    if (!FIELD_KEY_RE.test(key)) {
      return { ok: false, error: `第 ${n} 个字段的「字段标识」只能用英文字母开头，包含字母、数字、下划线（最多 31 位）` };
    }
    if (seen.has(key)) return { ok: false, error: `字段标识「${key}」重复了` };
    seen.add(key);
    if (!label) return { ok: false, error: `第 ${n} 个字段缺少显示名称` };

    const field: IndustryField = {
      key,
      label,
      type,
      required: Boolean(f.required),
    };
    const placeholder = String(f.placeholder || "").trim().slice(0, 200);
    if (placeholder) field.placeholder = placeholder;

    if (type === "select") {
      const rawOpts = Array.isArray(f.options) ? f.options : [];
      const options = rawOpts
        .map((o) => ({
          label: String(o?.label || "").trim().slice(0, 60),
          value: String(o?.value || "").trim().slice(0, 500),
        }))
        .filter((o) => o.label)
        .map((o) => ({ label: o.label, value: o.value || o.label }));
      if (options.length === 0) return { ok: false, error: `下拉字段「${label}」至少需要 1 个选项` };
      if (new Set(options.map((o) => o.label)).size !== options.length) {
        return { ok: false, error: `下拉字段「${label}」有重复的选项名称` };
      }
      if (options.length > 40) return { ok: false, error: `下拉字段「${label}」最多 40 个选项` };
      field.options = options;
      const def = String(f.defaultValue || "").trim();
      const defOpt = options.find((o) => o.value === def || o.label === def);
      field.defaultValue = defOpt ? defOpt.value : options[0].value;
    } else {
      const def = String(f.defaultValue || "").trim().slice(0, 500);
      if (def) field.defaultValue = def;
    }
    fields.push(field);
  }
  return { ok: true, fields };
}

/** {{key}} placeholders referenced by a prompt template. */
export function templateKeys(template: string): string[] {
  return [...new Set([...template.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))];
}
