import type { AspectRatioId, IndustryId, QualityLevel, StylePreset } from "@/types/studio";

export const INDUSTRY_META: Record<
  IndustryId,
  { label: string; shortLabel: string; description: string; accent: string }
> = {
  ecommerce: {
    label: "电商视觉",
    shortLabel: "电商",
    description: "商品主图、棚拍白底图、大促 Banner 背景",
    accent: "text-teal-600",
  },
  social: {
    label: "自媒体运营",
    shortLabel: "自媒体",
    description: "小红书封面、公众号头图、视频缩略图",
    accent: "text-sky-600",
  },
  "ui-brand": {
    label: "UI 与品牌",
    shortLabel: "UI 品牌",
    description: "App 图标、Logo 灵感、3D 官网运营视觉",
    accent: "text-cyan-600",
  },
  travel: {
    label: "旅游视觉",
    shortLabel: "旅游",
    description: "景区风光大片、精品民宿氛围、攻略封面与在地体验",
    accent: "text-emerald-600",
  },
  freeform: {
    label: "自由创作",
    shortLabel: "自由",
    description: "直接编写自定义提示词，不受模板约束",
    accent: "text-teal-600",
  },
};

export const ASPECT_RATIOS: Array<{
  id: AspectRatioId;
  label: string;
  hint: string;
  boxClass: string;
}> = [
  { id: "1:1", label: "1:1", hint: "主图 / 图标", boxClass: "w-5 h-5" },
  { id: "3:4", label: "3:4", hint: "小红书 / 竖版", boxClass: "w-4 h-5" },
  { id: "4:3", label: "4:3", hint: "展示 / 演示", boxClass: "w-5 h-4" },
  { id: "16:9", label: "16:9", hint: "头图 / Banner", boxClass: "w-6 h-3.5" },
  { id: "9:16", label: "9:16", hint: "海报 / 短视频", boxClass: "w-3.5 h-6" },
];

export const QUALITY_LEVELS: Array<{
  id: QualityLevel;
  label: string;
  desc: string;
}> = [
  { id: "standard", label: "标准", desc: "速度更快、成本更低" },
  { id: "hd", label: "高清 HD", desc: "细节锐利、商业可用" },
  { id: "ultra", label: "超清精细", desc: "最高画质与光影质感" },
];

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "commercial-photo",
    name: "商业摄影",
    description: "棚拍光影、微距质感、高商业完成度",
    promptSuffix:
      "commercial studio photography, soft diffused studio lighting, crisp textures, ultra sharp focus, shot on Hasselblad medium format camera, 8k editorial quality",
    badgeColor: "bg-teal-50 text-teal-700 border-teal-200",
  },
  {
    id: "editorial-lifestyle",
    name: "氛围美学",
    description: "自然光、杂志感、小红书高级滤镜",
    promptSuffix:
      "aesthetic lifestyle photography, natural warm sunlight, soft shadows, clean magazine editorial composition, subtle film grain, inviting atmosphere",
    badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    id: "3d-c4d",
    name: "3D C4D 渲染",
    description: "Octane / Blender 材质、运营插画质感",
    promptSuffix:
      "3D Cinema 4D Octane render, smooth matte clay and frosted glass materials, global illumination, soft rim lighting, clean modern tech aesthetic, ultra detailed",
    badgeColor: "bg-sky-50 text-sky-700 border-sky-200",
  },
  {
    id: "minimal-vector",
    name: "极简矢量",
    description: "扁平几何、品牌规范、干净边缘",
    promptSuffix:
      "minimalist vector graphic design, Swiss grid precision, clean geometric shapes, crisp edges, balanced negative space, contemporary brand identity style",
    badgeColor: "bg-cyan-50 text-cyan-700 border-cyan-200",
  },
  {
    id: "glassmorphism",
    name: "玻璃拟态",
    description: "磨砂半透明、渐变光晕、现代 UI",
    promptSuffix:
      "modern glassmorphism UI aesthetic, translucent frosted glass layers, subtle iridescent gradients, soft ambient glow, crisp specular highlights, Apple design language",
    badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    id: "guochao",
    name: "新国风",
    description: "东方美学、工笔质感、现代商业融合",
    promptSuffix:
      "modern Chinese aesthetic, refined oriental art direction, delicate mineral pigments and silk texture, harmonious contemporary composition, luxury editorial finish",
    badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
  },
  {
    id: "cyber-tech",
    name: "科技光感",
    description: "未来感、高对比光效、数码潮流",
    promptSuffix:
      "futuristic tech visual, sleek dark obsidian surfaces, subtle cyan and sky-blue rim lighting, high contrast volumetric light, precision industrial aesthetic",
    badgeColor: "bg-slate-100 text-slate-700 border-slate-300",
  },
  {
    id: "none",
    name: "无额外风格",
    description: "完全按你的提示词自由发挥",
    promptSuffix: "",
    badgeColor: "bg-slate-50 text-slate-600 border-slate-200",
  },
];

export const COMMON_IMAGE_MODELS = [
  { id: "gpt-image-1", label: "gpt-image-1 (OpenAI 最新图像模型)" },
  { id: "dall-e-3", label: "dall-e-3 (经典高清绘图)" },
  { id: "dall-e-2", label: "dall-e-2 (轻量兼容)" },
  { id: "flux-pro", label: "flux-pro (中转站常见)" },
  { id: "flux-schnell", label: "flux-schnell (快速生成)" },
];
