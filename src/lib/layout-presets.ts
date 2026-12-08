import type { AspectRatioId, DepthLayer, IndustryId, LayoutRegion } from "@/types/studio";

export const DEPTH_LAYER_META: Record<
  DepthLayer,
  {
    label: string;
    enLabel: string;
    boxBg: string;
    boxBorder: string;
    badgeBg: string;
    textColor: string;
  }
> = {
  foreground: {
    label: "前景 / 近景",
    enLabel: "Foreground (closest to camera)",
    boxBg: "bg-teal-500/20",
    boxBorder: "border-teal-500",
    badgeBg: "bg-teal-600 text-white",
    textColor: "text-teal-950",
  },
  midground: {
    label: "中景 / 主体",
    enLabel: "Midground (main focal subject)",
    boxBg: "bg-sky-500/20",
    boxBorder: "border-sky-500",
    badgeBg: "bg-sky-600 text-white",
    textColor: "text-sky-950",
  },
  background: {
    label: "远景 / 背景",
    enLabel: "Background (distant backdrop)",
    boxBg: "bg-emerald-500/18",
    boxBorder: "border-emerald-500",
    badgeBg: "bg-emerald-600 text-white",
    textColor: "text-emerald-950",
  },
  "text-overlay": {
    label: "文案 / 标题区",
    enLabel: "Typography / Headline Overlay",
    boxBg: "bg-amber-500/20",
    boxBorder: "border-amber-500",
    badgeBg: "bg-amber-600 text-white",
    textColor: "text-amber-950",
  },
  "negative-space": {
    label: "纯留白区",
    enLabel: "Clean empty negative space",
    boxBg: "bg-slate-400/15",
    boxBorder: "border-slate-500 border-dashed",
    badgeBg: "bg-slate-600 text-white",
    textColor: "text-slate-800",
  },
};

export interface LayoutPreset {
  id: string;
  name: string;
  industry?: IndustryId;
  /** Applicable industry category IDs; empty array means universal (all industries). */
  industryIds?: string[];
  aspectRatio?: AspectRatioId;
  sceneHint: string;
  regions: Omit<LayoutRegion, "id">[];
}

export const LAYOUT_PRESETS: LayoutPreset[] = [
  {
    id: "travel-thirds",
    name: "旅游三层风光",
    industry: "travel",
    sceneHint: "高质感自然风光摄影，通透清新空气感",
    regions: [
      {
        depth: "background",
        content: "晴朗淡蓝天空、柔和白云与连绵远方雪山",
        x: 2,
        y: 2,
        w: 96,
        h: 34,
      },
      {
        depth: "midground",
        content: "清澈碧绿的湖泊倒映雪山，岸边延伸的木质栈道",
        x: 6,
        y: 36,
        w: 88,
        h: 34,
      },
      {
        depth: "foreground",
        content: "盛开的小野花与木栈道近景，一名旅行者背影眺望远方",
        x: 10,
        y: 68,
        w: 80,
        h: 30,
      },
    ],
  },
  {
    id: "social-top-space",
    name: "小红书顶留白封面",
    industry: "social",
    sceneHint: "小红书高点击率治愈系生活封面",
    regions: [
      {
        depth: "negative-space",
        content: "干净通透的浅色天空或纯色背景留白，方便后期放大号标题",
        x: 4,
        y: 3,
        w: 92,
        h: 30,
      },
      {
        depth: "midground",
        content: "画面核心主角（如精致咖啡、民宿窗景或目的地标志建筑）",
        x: 12,
        y: 35,
        w: 76,
        h: 45,
      },
      {
        depth: "foreground",
        content: "虚化的绿植叶片或桌面边缘道具，增加画面层次感",
        x: 5,
        y: 78,
        w: 90,
        h: 20,
      },
    ],
  },
  {
    id: "ecom-hero-stage",
    name: "电商主图黄金构图",
    industry: "ecommerce",
    sceneHint: "高端商业影棚商品主图摄影",
    regions: [
      {
        depth: "background",
        content: "柔和浅薄荷与米白渐变影棚背景，带轻柔自然窗影",
        x: 2,
        y: 2,
        w: 96,
        h: 40,
      },
      {
        depth: "midground",
        content: "居中摆放的核心商品主体，材质锐利清晰、高光通透",
        x: 24,
        y: 22,
        w: 52,
        h: 56,
      },
      {
        depth: "foreground",
        content: "洞石大理石展台表面，点缀水波纹与自然接触阴影",
        x: 8,
        y: 72,
        w: 84,
        h: 26,
      },
    ],
  },
  {
    id: "split-banner",
    name: "左文右图 Banner",
    industry: "ui-brand",
    sceneHint: "现代官网首屏或活动横幅视觉",
    regions: [
      {
        depth: "negative-space",
        content: "左侧大面积干净浅色留白区域，无杂物干扰，预留主标题排版",
        x: 3,
        y: 8,
        w: 44,
        h: 84,
      },
      {
        depth: "midground",
        content: "右侧视觉核心主体（3D 玻璃拟态视觉 / 精致产品 / 风景主图）",
        x: 50,
        y: 10,
        w: 46,
        h: 80,
      },
    ],
  },
];

function describePosition(x: number, y: number, w: number, h: number): string {
  const cx = x + w / 2;
  const cy = y + h / 2;

  const vPos = cy < 33 ? "top" : cy > 67 ? "bottom" : "middle";
  const hPos = cx < 33 ? "left" : cx > 67 ? "right" : "center";

  const positionPhrase =
    vPos === "middle" && hPos === "center"
      ? "center of the frame"
      : `${vPos}-${hPos} area`;

  const areaPct = Math.round((w * h) / 100);
  const sizeHint =
    areaPct >= 40 ? "large dominant" : areaPct >= 18 ? "medium-sized" : "accent";

  return `${positionPhrase} (${sizeHint} region, x:${Math.round(x)}%-${Math.round(
    x + w
  )}%, y:${Math.round(y)}%-${Math.round(y + h)}%)`;
}

export function compileLayoutPrompt(
  sceneSummary: string,
  regions: LayoutRegion[],
  aspectRatio: AspectRatioId
): { rawPrompt: string; compiledSpatialText: string } {
  const activeRegions = regions.filter((r) => r.content.trim().length > 0);

  // Order layers naturally from background -> midground -> foreground -> negative space -> text overlay
  const order: Record<DepthLayer, number> = {
    background: 1,
    midground: 2,
    foreground: 3,
    "negative-space": 4,
    "text-overlay": 5,
  };

  const sorted = [...activeRegions].sort((a, b) => order[a.depth] - order[b.depth]);

  const lines = sorted.map((r) => {
    const pos = describePosition(r.x, r.y, r.w, r.h);
    const layer = DEPTH_LAYER_META[r.depth].enLabel;
    const text = r.content.trim();

    if (r.depth === "text-overlay") {
      return `In the ${pos} [${layer}]: clearly render bold, crisp, well-designed commercial typography text reading "${text}", high legibility and balanced spacing`;
    }

    if (r.depth === "negative-space") {
      const wantsEmptySpace = /(留白|空白|无文字|不加字|blank|empty|negative space|no text)/i.test(
        text
      );
      if (wantsEmptySpace) {
        return `In the ${pos} [${layer}]: keep clean uncluttered empty negative space (${text}), strictly no text or letters`;
      }
      // If the user typed actual ad copy/slogan inside the box, render it as clear typography!
      return `In the ${pos} [Typography / Headline]: clearly render crisp, legible commercial headline text reading "${text}"`;
    }

    return `In the ${pos} [${layer}]: ${text}`;
  });

  const summary = sceneSummary.trim();
  const header = summary
    ? `${summary}. Strictly follow this exact spatial composition for a ${aspectRatio} frame:`
    : `Strictly follow this exact spatial composition for a ${aspectRatio} frame:`;

  const compiledSpatialText =
    lines.length > 0 ? `${header} ${lines.join("; ")}.` : summary;

  const rawSummaryParts = [
    summary,
    ...sorted.map((r) => `[${DEPTH_LAYER_META[r.depth].label}] ${r.content.trim()}`),
  ].filter(Boolean);

  return {
    rawPrompt: rawSummaryParts.join(" · "),
    compiledSpatialText,
  };
}
