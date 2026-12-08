export type IndustryId = string;

export interface IndustryCategory {
  id: string;
  name: string;
  shortName: string;
  description: string;
  icon: string;
  enabled: boolean;
  sortOrder: number;
}

export type StudioMode = "standard" | "pro";

export type DepthLayer =
  | "foreground"
  | "midground"
  | "background"
  | "text-overlay"
  | "negative-space";

export interface LayoutRegion {
  id: string;
  content: string;
  depth: DepthLayer;
  x: number; // 0-100 (%)
  y: number; // 0-100 (%)
  w: number; // 10-100 (%)
  h: number; // 10-100 (%)
}

export type AspectRatioId = "1:1" | "16:9" | "9:16" | "4:3" | "3:4";

export type QualityLevel = "standard" | "hd" | "ultra";

export interface ApiProfile {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  imageModel: string;
  chatModel: string; // Used for optional prompt enhancement/translation
  createdAt: number;
}

export interface StylePreset {
  id: string;
  name: string;
  description: string;
  promptSuffix: string;
  badgeColor: string;
}

export interface IndustryFieldOption {
  label: string;
  value: string;
}

export interface IndustryField {
  key: string;
  label: string;
  type: "text" | "select" | "textarea";
  placeholder?: string;
  options?: IndustryFieldOption[];
  defaultValue?: string;
  required?: boolean;
}

export interface IndustryPreset {
  id: string;
  industry: IndustryId;
  name: string;
  description: string;
  defaultAspectRatio: AspectRatioId;
  defaultStyleId: string;
  defaultQuality: QualityLevel;
  fields: IndustryField[];
  promptTemplate: string; // Uses {{fieldKey}} placeholders
  learnedStylePrompt?: string; // Optional Style DNA learned from sample images
  isCustom?: boolean;
  isMaterialLibrary?: boolean;
  materialItemCount?: number;
  materialSummaryZh?: string;
}

export interface GenerationParams {
  industry: IndustryId;
  presetId: string;
  presetName: string;
  rawPrompt: string;
  compiledPrompt: string;
  negativePrompt: string;
  aspectRatio: AspectRatioId;
  quality: QualityLevel;
  styleId: string;
  count: number; // 1 to 4
  fieldValues: Record<string, string>;
  enhancePrompt: boolean;
}

export interface GeneratedImageRecord {
  id: string;
  batchId: string;
  dataUrl: string; // Persisted base64 data URL in IndexedDB so temporary URLs never expire
  revisedPrompt?: string;
  compiledPrompt: string;
  rawPrompt: string;
  negativePrompt?: string;
  industry: IndustryId;
  presetId: string;
  presetName: string;
  aspectRatio: AspectRatioId;
  resolvedSize: string;
  quality: QualityLevel;
  styleId: string;
  model: string;
  profileName: string;
  fieldValues: Record<string, string>;
  mode?: StudioMode;
  layoutRegions?: LayoutRegion[];
  favorite: boolean;
  createdAt: number;
}

export interface GenerateApiRequest {
  baseUrl: string;
  apiKey: string;
  model: string;
  prompt: string;
  aspectRatio: AspectRatioId;
  quality: QualityLevel;
  count: number;
}

export interface GenerateApiImageResult {
  dataUrl: string;
  revisedPrompt?: string;
  resolvedSize: string;
}

export type TaskStatus = "PENDING" | "RUNNING" | "SUCCESS" | "PARTIAL" | "FAILED";

export interface GenerationTaskRecord {
  id: string;
  modelId: string;
  modelDisplayName: string;
  industry: string;
  presetName: string;
  mode: StudioMode;
  aspectRatio: AspectRatioId;
  quality: QualityLevel;
  rawPrompt: string;
  status: TaskStatus;
  requestedCount: number;
  succeededCount: number;
  totalCharged: number;
  refundedAmount: number;
  errorMessage?: string;
  createdAt: number;
  finishedAt?: number;
  assets: GeneratedImageRecord[];
}
