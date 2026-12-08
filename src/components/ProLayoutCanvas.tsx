"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Grid3X3,
  Layers,
  Move,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { AspectRatioId, DepthLayer, LayoutRegion } from "@/types/studio";
import { ASPECT_RATIOS } from "@/lib/styles";
import { DEPTH_LAYER_META, LAYOUT_PRESETS, type LayoutPreset } from "@/lib/layout-presets";

interface ProLayoutCanvasProps {
  aspectRatio: AspectRatioId;
  sceneSummary: string;
  regions: LayoutRegion[];
  presets?: LayoutPreset[];
  hidePresetBar?: boolean;
  /** Ratios allowed in the current category (defaults to all). */
  ratios?: typeof ASPECT_RATIOS;
  onChangeAspectRatio: (ratio: AspectRatioId) => void;
  onChangeSceneSummary: (val: string) => void;
  onChangeRegions: (next: LayoutRegion[]) => void;
}

const ASPECT_PADDING: Record<AspectRatioId, string> = {
  "1:1": "aspect-square",
  "3:4": "aspect-[3/4]",
  "4:3": "aspect-[4/3]",
  "16:9": "aspect-video",
  "9:16": "aspect-[9/16] max-w-[230px] mx-auto",
};

type DragState = {
  id: string;
  mode: "move" | "resize";
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
};

export function ProLayoutCanvas({
  aspectRatio,
  sceneSummary,
  regions,
  presets,
  hidePresetBar = false,
  ratios = ASPECT_RATIOS,
  onChangeAspectRatio,
  onChangeSceneSummary,
  onChangeRegions,
}: ProLayoutCanvasProps) {
  const effectivePresets = presets && presets.length > 0 ? presets : LAYOUT_PRESETS;
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(regions[0]?.id || null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  // Keep selectedId valid if regions change externally (e.g., preset switch)
  useEffect(() => {
    if (regions.length > 0 && !regions.some((r) => r.id === selectedId)) {
      setSelectedId(regions[0].id);
    } else if (regions.length === 0) {
      setSelectedId(null);
    }
  }, [regions, selectedId]);

  // Global pointer listeners during drag/resize for buttery-smooth interaction
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;

      const dxPct = ((e.clientX - dragState.startClientX) / rect.width) * 100;
      const dyPct = ((e.clientY - dragState.startClientY) / rect.height) * 100;

      onChangeRegions(
        regions.map((r) => {
          if (r.id !== dragState.id) return r;
          if (dragState.mode === "move") {
            const nextX = Math.max(0, Math.min(100 - r.w, dragState.origX + dxPct));
            const nextY = Math.max(0, Math.min(100 - r.h, dragState.origY + dyPct));
            return { ...r, x: Math.round(nextX), y: Math.round(nextY) };
          } else {
            const nextW = Math.max(16, Math.min(100 - r.x, dragState.origW + dxPct));
            const nextH = Math.max(12, Math.min(100 - r.y, dragState.origH + dyPct));
            return { ...r, w: Math.round(nextW), h: Math.round(nextH) };
          }
        })
      );
    };

    const handlePointerUp = () => {
      setDragState(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [dragState, regions, onChangeRegions]);

  const selectedRegion = regions.find((r) => r.id === selectedId) || null;

  const handleAddRegion = (depth: DepthLayer) => {
    const id = `reg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const defaults: Record<DepthLayer, { x: number; y: number; w: number; h: number; content: string }> = {
      background: { x: 4, y: 4, w: 92, h: 30, content: "远景背景元素（如天空、山脉、建筑轮廓）" },
      midground: { x: 18, y: 32, w: 64, h: 36, content: "中景核心主体" },
      foreground: { x: 10, y: 70, w: 80, h: 26, content: "前景近景元素（增加画面纵深感）" },
      "text-overlay": { x: 8, y: 6, w: 84, h: 20, content: "输入要直接生成的标题/促销文案" },
      "negative-space": { x: 6, y: 6, w: 88, h: 24, content: "干净纯色/天空留白，不生成文字" },
    };
    const d = defaults[depth];
    const next: LayoutRegion = { id, depth, ...d };
    onChangeRegions([...regions, next]);
    setSelectedId(id);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = effectivePresets.find((p) => p.id === presetId);
    if (!preset) return;
    const now = Date.now();
    const mapped: LayoutRegion[] = preset.regions.map((r, i) => ({
      ...r,
      id: `reg-${now}-${i}`,
    }));
    if (preset.aspectRatio) {
      onChangeAspectRatio(preset.aspectRatio);
    }
    onChangeSceneSummary(preset.sceneHint);
    onChangeRegions(mapped);
    setSelectedId(mapped[0]?.id || null);
  };

  const handleUpdateSelected = (patch: Partial<LayoutRegion>) => {
    if (!selectedId) return;
    onChangeRegions(regions.map((r) => (r.id === selectedId ? { ...r, ...patch } : r)));
  };

  const handleDeleteRegion = (id: string) => {
    onChangeRegions(regions.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-3.5">
      {/* Quick Layout Presets */}
      {!hidePresetBar && (
        <div className="rounded-2xl border border-teal-100/90 bg-white p-3.5 shadow-xs">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Grid3X3 className="h-3.5 w-3.5 text-teal-500" />
              一键套用专业构图（可拖拽微调）
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {effectivePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset.id)}
                className="rounded-lg border border-teal-200/80 bg-[#f6fbfa] px-2.5 py-1 text-[11px] font-medium text-teal-800 transition hover:border-teal-400 hover:bg-teal-50"
              >
                {preset.name}
              </button>
            ))}
          </div>

          {/* Global Scene Summary */}
          <div className="mt-3">
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              整体画面基调 / 场景总述
            </label>
            <input
              type="text"
              value={sceneSummary}
              onChange={(e) => onChangeSceneSummary(e.target.value)}
              placeholder="例：高质感川西旅游风光摄影，清新通透电影级调色"
              className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-teal-400 focus:bg-white"
            />
          </div>
        </div>
      )}

      {/* Interactive WYSIWYG Canvas */}
      <div className="rounded-2xl border border-teal-100/90 bg-white p-3.5 shadow-xs">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Move className="h-3.5 w-3.5 text-sky-500" />
            构图画板（{aspectRatio}）
          </span>
          <span className="text-[10px] text-slate-400">拖动框体定位 · 右下角缩放</span>
        </div>

        {/* Inline Aspect Ratio Selector directly above canvas */}
        <div
          className="mb-3 grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${Math.max(ratios.length, 1)}, minmax(0, 1fr))` }}
        >
          {ratios.map((item) => {
            const active = aspectRatio === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeAspectRatio(item.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-1.5 transition ${
                  active
                    ? "border-teal-400 bg-teal-50 text-teal-700 shadow-xs"
                    : "border-slate-200/80 bg-[#f8fcfb] text-slate-500 hover:border-teal-200 hover:text-slate-700"
                }`}
              >
                <div
                  className={`rounded-[2px] border ${item.boxClass} ${
                    active ? "border-teal-500 bg-teal-200/50" : "border-slate-400"
                  }`}
                />
                <span className="font-mono text-[10px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Canvas Box */}
        <div
          ref={canvasRef}
          className={`relative w-full select-none overflow-hidden rounded-xl border-2 border-teal-200/90 bg-[#f4faf9] ${ASPECT_PADDING[aspectRatio]}`}
        >
          {/* Rule of Thirds Grid */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute top-1/3 inset-x-0 border-t border-dashed border-teal-300/60" />
            <div className="absolute top-2/3 inset-x-0 border-t border-dashed border-teal-300/60" />
            <div className="absolute left-1/3 inset-y-0 border-l border-dashed border-teal-300/60" />
            <div className="absolute left-2/3 inset-y-0 border-l border-dashed border-teal-300/60" />
          </div>

          {regions.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-xs text-slate-400">
              <Layers className="mb-1.5 h-6 w-6 text-teal-300" />
              点击下方按钮添加「前景 / 中景 / 远景 / 留白区」框体
            </div>
          )}

          {/* Draggable / Resizable Regions */}
          {regions.map((reg) => {
            const meta = DEPTH_LAYER_META[reg.depth];
            const isSelected = reg.id === selectedId;
            return (
              <div
                key={reg.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedId(reg.id);
                  setDragState({
                    id: reg.id,
                    mode: "move",
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origX: reg.x,
                    origY: reg.y,
                    origW: reg.w,
                    origH: reg.h,
                  });
                }}
                style={{
                  left: `${reg.x}%`,
                  top: `${reg.y}%`,
                  width: `${reg.w}%`,
                  height: `${reg.h}%`,
                }}
                className={`absolute flex cursor-grab flex-col justify-between rounded-lg border-2 p-1.5 transition-shadow active:cursor-grabbing ${meta.boxBg} ${meta.boxBorder} ${
                  isSelected ? "z-20 shadow-md ring-2 ring-teal-500/40" : "z-10 opacity-90 hover:opacity-100"
                }`}
              >
                {/* Top badge */}
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`truncate rounded px-1.5 py-0.5 text-[9px] font-semibold leading-none ${meta.badgeBg}`}
                  >
                    {meta.label}
                  </span>
                  <span className="hidden font-mono text-[9px] text-slate-600 sm:inline">
                    {reg.w}×{reg.h}
                  </span>
                </div>

                {/* Content preview inside box */}
                <p
                  className={`mt-1 line-clamp-2 text-[10px] font-medium leading-tight ${meta.textColor}`}
                >
                  {reg.content || "点击下方填写此区域画面内容"}
                </p>

                {/* Bottom-Right Resize Handle */}
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedId(reg.id);
                    setDragState({
                      id: reg.id,
                      mode: "resize",
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: reg.x,
                      origY: reg.y,
                      origW: reg.w,
                      origH: reg.h,
                    });
                  }}
                  title="拖拽缩放框体大小"
                  className="absolute right-0.5 bottom-0.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border-r-2 border-b-2 border-teal-700/70 bg-white/70"
                />
              </div>
            );
          })}
        </div>

        {/* Add Layer Buttons */}
        <div className="mt-3 grid grid-cols-5 gap-1">
          {(
            ["foreground", "midground", "background", "text-overlay", "negative-space"] as DepthLayer[]
          ).map((depth) => (
            <button
              key={depth}
              type="button"
              onClick={() => handleAddRegion(depth)}
              className="inline-flex items-center justify-center gap-0.5 rounded-lg border border-slate-200 bg-[#f8fcfb] px-1.5 py-1.5 text-[10px] font-medium text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
            >
              <Plus className="h-3 w-3 shrink-0 text-teal-500" />
              {DEPTH_LAYER_META[depth].label.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Region Editor */}
      {selectedRegion && (
        <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-b from-sky-50/50 to-white p-3.5 shadow-xs">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Sparkles className="h-3.5 w-3.5 text-sky-500" />
              当前选中区域设置
            </span>
            <button
              type="button"
              onClick={() => handleDeleteRegion(selectedRegion.id)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-rose-500 transition hover:bg-rose-50"
            >
              <Trash2 className="h-3 w-3" />
              删除此框
            </button>
          </div>

          {/* Depth Layer Selector */}
          <div className="mb-2.5 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            {(
              ["foreground", "midground", "background", "text-overlay", "negative-space"] as DepthLayer[]
            ).map((depth) => {
              const active = selectedRegion.depth === depth;
              return (
                <button
                  key={depth}
                  type="button"
                  onClick={() => handleUpdateSelected({ depth })}
                  className={`rounded-lg border px-1.5 py-1.5 text-[10px] font-medium transition ${
                    active
                      ? "border-teal-500 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-500 hover:border-teal-200"
                  }`}
                >
                  {DEPTH_LAYER_META[depth].label.split(" ")[0]}
                </button>
              );
            })}
          </div>

          {/* Region Content Input */}
          <div>
            <label className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-600">
              <span>该区域要生成什么画面？</span>
              <span className="font-mono text-[10px] text-slate-400">
                位置 X:{selectedRegion.x}% Y:{selectedRegion.y}% · 尺寸 {selectedRegion.w}%×
                {selectedRegion.h}%
              </span>
            </label>
            <textarea
              rows={2}
              value={selectedRegion.content}
              onChange={(e) => handleUpdateSelected({ content: e.target.value })}
              placeholder="描述这个框里具体出现的元素、光影或留白要求..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder-slate-400 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/15"
            />
          </div>
        </div>
      )}
    </div>
  );
}
