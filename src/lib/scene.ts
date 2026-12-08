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
