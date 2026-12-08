export type IndustryId = string;

export interface IndustryCategory {
  id: string;
  name: string;
  shortName: string;
  description: string;
  icon: string;
  enabled: boolean;
  sortOrder: number;
  config?: import("@/lib/category-config").CategoryConfig;
}

/** Visual style as exposed to the studio (the English prompt text stays server-side). */
export interface PublicStyle {
  id: string;
  name: string;
  description: string;
  /** Applicable industry category IDs; empty array means universal (all industries). */
  industryIds: string[];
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
  /** Applicable industry category IDs; empty array means universal (all industries). */
  industryIds?: string[];
  name: string;
  description: string;
  defaultAspectRatio: AspectRatioId;
  defaultStyleId: string;
  defaultQuality: QualityLevel;
  fields: IndustryField[];
  promptTemplate: string; // Uses {{fieldKey}} placeholders
  learnedStylePrompt?: string; // Optional Style DNA learned from sample images
  isCustom?: boolean;
  /** For user presets: the admin scene this preset is based on. */
  baseSceneId?: string;
  /** True when the scene has admin-distilled style DNA applied server-side. */
  hasStyleDna?: boolean;
  /** Whether users can / must attach a subject image (product / person photo). */
  subjectMode?: SubjectMode;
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
  dataUrl: string; // Authenticated server URL (/api/assets/:id)
  /** Upstream-revised prompt. Only returned to admins. */
  revisedPrompt?: string;
  /** Final English prompt sent upstream. Only returned to admins. */
  compiledPrompt?: string;
  /** Human readable Chinese summary of what was requested. */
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
  fieldValues: Record<string, string>;
  mode?: StudioMode;
  layoutRegions?: LayoutRegion[];
  /** Subject image used for this work (for Remix), if any. */
  subjectUploadId?: string;
  favorite: boolean;
  createdAt: number;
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

export interface ClientUser {
  id: string;
  username: string;
  email: string;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "BANNED";
  credits: number;
  totalRecharged: number;
  totalConsumed: number;
  mustChangePassword?: boolean;
  createdAt: number;
}

export interface PublicSettings {
  allowRegister: boolean;
  creditsPerYuan: number;
  registerBonusCredits: number;
  siteName: string;
  rechargeNotice: string;
  /** Extra credits per image when a subject image is attached. */
  subjectExtraCredits?: number;
}

export interface PublicModelTier {
  id: QualityLevel;
  price: number;
}

export interface PublicModelPricing {
  id: string;
  displayName: string;
  modelId: string;
  /** Only tiers the admin enabled for this model, in display order. */
  tiers: PublicModelTier[];
  /** Actual output ratio per requested ratio when they differ, e.g. { "3:4": "2:3" }. */
  actualRatios: Partial<Record<AspectRatioId, string>>;
  /** Can take a subject image (/v1/images/edits). */
  supportsEdit: boolean;
  /** Applicable industry category IDs; empty array means universal (all industries). */
  industryIds: string[];
}

export type SubjectMode = "none" | "optional" | "required";

/** An image the user uploaded (e.g. a product photo) and can reuse as a subject image. */
export interface UserUpload {
  id: string;
  url: string;
  label: string;
  createdAt: number;
}

/** Body of POST /api/generate and POST /api/prompt/preview. */
export interface GenerateRequestPayload {
  modelPricingId: string;
  mode: StudioMode;
  categoryId: string;
  /** Standard mode: admin scene id. */
  sceneId?: string;
  /** Standard mode: optional user preset id (based on sceneId). */
  userPresetId?: string;
  fieldValues?: Record<string, string>;
  /** Pro mode */
  proSceneSummary?: string;
  layoutRegions?: LayoutRegion[];
  styleId: string;
  negativePrompt?: string;
  /** Style DNA the user extracted from their own reference images. */
  referenceStyleDna?: string;
  /** Standard mode: user upload id used as the subject image (product / person to keep). */
  subjectUploadId?: string;
  /** Text the user wants rendered in the image (kept verbatim). */
  addText?: string;
  /** "product" = printed on the subject (needs a subject image), "scene" = headline in the picture. */
  textPlacement?: "product" | "scene";
  aspectRatio: AspectRatioId;
  quality: QualityLevel;
  count: number;
  enhancePrompt?: boolean;
}
