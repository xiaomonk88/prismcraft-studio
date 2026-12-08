"use client";

import React, { useRef, useState } from "react";
import { AlertCircle, Check, ImagePlus, Loader2, Package, Trash2, X } from "lucide-react";
import type { UserUpload } from "@/types/studio";

const MAX_DIM = 2048;
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Downscale to at most 2048px. PNG/WEBP stay PNG (keeps transparent cut-outs of products),
 * everything else becomes high-quality JPEG.
 */
async function prepareImage(file: File): Promise<string> {
  const keepPng = file.type === "image/png" || file.type === "image/webp";
  const src = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = src;
  });
  const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return keepPng ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.92);
}

interface Props {
  mode: "optional" | "required";
  uploads: UserUpload[];
  selectedId: string;
  extraCredits: number;
  /** No model in this category can take a subject image */
  noCapableModel: boolean;
  onSelect: (id: string) => void;
  onUploaded: (upload: UserUpload) => void;
  onDeleted: (id: string) => void;
}

export function SubjectImagePanel({
  mode,
  uploads,
  selectedId,
  extraCredits,
  noCapableModel,
  onSelect,
  onUploaded,
  onDeleted,
}: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const selected = uploads.find((u) => u.id === selectedId) || null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      setError("仅支持 PNG / JPG / WEBP 图片");
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await prepareImage(file);
      if (dataUrl.length * 0.75 > MAX_BYTES) {
        setError("图片太大（压缩后仍超过 10MB），请换一张");
        return;
      }
      const res = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl, label: file.name.replace(/\.[^.]+$/, "").slice(0, 60) }),
      });
      const data = await res.json();
      if (!res.ok || !data.upload) {
        setError(data.error || "上传失败");
        return;
      }
      onUploaded(data.upload);
      onSelect(data.upload.id);
    } catch {
      setError("读取图片失败，请换一张重试");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("从「我的素材」中删除这张图片？已生成的作品不受影响。")) return;
    const res = await fetch(`/api/uploads?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      onDeleted(id);
      if (id === selectedId) onSelect("");
    }
  };

  return (
    <div className="rounded-2xl border border-sky-200/90 bg-white p-4 shadow-xs">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Package className="h-3.5 w-3.5 text-sky-500" />
          主体图（商品 / 人物照片）
          {mode === "required" ? (
            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600">必传</span>
          ) : (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-normal text-slate-500">可选</span>
          )}
        </span>
        {extraCredits > 0 && (
          <span className="text-[10px] text-amber-600">使用主体图每张 +{extraCredits} 积分</span>
        )}
      </div>
      <p className="mb-3 text-[11px] leading-relaxed text-slate-500">
        生成时会<strong className="text-slate-700">保持图中主体的外观不变</strong>，只重新生成背景、光影和构图。建议用主体清晰、背景干净的照片。
      </p>

      {noCapableModel && (
        <div className="mb-3 flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          当前类目暂无支持主体图的模型，请联系管理员。
        </div>
      )}

      {selected ? (
        <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50/50 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={selected.url} alt={selected.label} className="h-16 w-16 rounded-lg border border-white object-contain bg-white" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-slate-700">{selected.label || "主体图"}</div>
            <div className="text-[10px] text-teal-700">已选为本次生成的主体</div>
          </div>
          <button
            type="button"
            onClick={() => onSelect("")}
            title="不使用主体图"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-sky-300 bg-sky-50/40 py-5 text-xs text-sky-700 transition hover:bg-sky-50 disabled:opacity-60"
        >
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
          {uploading ? "上传中..." : "点击上传主体图"}
          <span className="text-[10px] text-slate-400">PNG / JPG / WEBP，透明底商品图会保留透明背景</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      <div className="mt-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowLibrary((v) => !v)}
          className="text-[11px] font-medium text-teal-600 hover:underline"
        >
          {showLibrary ? "收起我的素材" : `从我的素材中选择（${uploads.length}）`}
        </button>
        {selected && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="text-[11px] text-slate-500 hover:text-teal-600"
          >
            {uploading ? "上传中..." : "换一张"}
          </button>
        )}
      </div>

      {showLibrary && (
        <div className="mt-2 grid max-h-56 grid-cols-4 gap-1.5 overflow-y-auto">
          {uploads.length === 0 && <div className="col-span-4 py-4 text-center text-[11px] text-slate-400">还没有上传过图片</div>}
          {uploads.map((u) => {
            const active = u.id === selectedId;
            return (
              <div key={u.id} className="group relative">
                <button
                  type="button"
                  onClick={() => onSelect(active ? "" : u.id)}
                  title={u.label}
                  className={`block aspect-square w-full overflow-hidden rounded-lg border-2 bg-white ${
                    active ? "border-teal-500" : "border-transparent hover:border-teal-200"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u.url} alt={u.label} loading="lazy" className="h-full w-full object-contain" />
                  {active && (
                    <span className="absolute top-1 left-1 rounded-full bg-teal-500 p-0.5 text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(u.id)}
                  title="删除"
                  className="absolute top-1 right-1 hidden rounded bg-white/90 p-0.5 text-slate-500 hover:text-rose-500 group-hover:block"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <div className="mt-2 flex items-start gap-1.5 text-[11px] text-rose-600">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
