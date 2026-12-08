"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Globe,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Power,
  Save,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { AspectRatioId, IndustryCategory, IndustryField } from "@/types/studio";
import { AdminSceneTemplateEditor } from "./AdminSceneTemplateEditor";
import { AdminCategoryConfigModal } from "./AdminCategoryConfigModal";
import { ASPECT_RATIOS } from "@/lib/styles";

interface MaterialItemRow {
  id: string;
  url: string;
  label: string;
  isPrimary: boolean;
  createdAt: number;
}

interface AdminCategoryRow extends IndustryCategory {
  sceneCount: number;
}

export interface MaterialCollectionRow {
  id: string;
  industry: string;
  name: string;
  description: string;
  defaultAspectRatio: AspectRatioId;
  defaultStyleId: string;
  promptHint: string;
  styleSummaryZh: string;
  styleDnaEn: string;
  useNativeReference: boolean;
  enabled: boolean;
  lastDistilledAt: number | null;
  distilledCount: number;
  createdAt: number;
  items: MaterialItemRow[];
  fields: IndustryField[];
  promptTemplate: string;
  usesDefaultForm: boolean;
}

interface AdminMaterialLibraryProps {
  onNotify: (msg: string) => void;
  onCountChange?: (count: number) => void;
}

const ICON_OPTIONS = [
  { id: "shopping-bag", label: "购物袋（电商）" },
  { id: "trending-up", label: "增长趋势（自媒体）" },
  { id: "palette", label: "调色盘（UI/设计）" },
  { id: "compass", label: "指南针（旅游）" },
  { id: "sparkles", label: "星芒（通用/创意）" },
  { id: "utensils", label: "餐饮美食" },
  { id: "home", label: "房产家装" },
  { id: "camera", label: "摄影写真" },
  { id: "briefcase", label: "商务办公" },
  { id: "graduation-cap", label: "教育培训" },
];

async function compressFile(file: File, maxDim = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function AdminMaterialLibrary({
  onNotify,
  onCountChange,
}: AdminMaterialLibraryProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [collections, setCollections] = useState<MaterialCollectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [industryFilter, setIndustryFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Modals
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [configCat, setConfigCat] = useState<AdminCategoryRow | null>(null);
  // Bumped after each template save so the editor reloads from the server state
  const [templateVersion, setTemplateVersion] = useState(0);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catForm, setCatForm] = useState({
    name: "",
    shortName: "",
    description: "",
    icon: "sparkles",
    sortOrder: 60,
  });

  const [createSceneOpen, setCreateSceneOpen] = useState(false);
  const [newScene, setNewScene] = useState({
    industry: "travel",
    name: "",
    description: "",
    defaultAspectRatio: "3:4" as AspectRatioId,
    promptHint: "",
    useNativeReference: false,
  });

  const [uploading, setUploading] = useState(false);
  const [distilling, setDistilling] = useState(false);
  const [researching, setResearching] = useState(false);
  const [researchGuidance, setResearchGuidance] = useState("");
  const [configuredResearchModel, setConfiguredResearchModel] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable fields for active scene
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editRatio, setEditRatio] = useState<AspectRatioId>("3:4");
  const [editSummaryZh, setEditSummaryZh] = useState("");
  const [editDnaEn, setEditDnaEn] = useState("");
  const [editPromptHint, setEditPromptHint] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, matRes, setRes] = await Promise.all([
        fetch("/api/admin/categories"),
        fetch("/api/admin/materials"),
        fetch("/api/admin/settings"),
      ]);
      const [catData, matData, setData] = await Promise.all([
        catRes.json(),
        matRes.json(),
        setRes.json(),
      ]);
      if (setData?.settings?.researchModelId) {
        setConfiguredResearchModel(setData.settings.researchModelId);
      }

      if (Array.isArray(catData.categories)) {
        setCategories(catData.categories);
        if (catData.categories[0]) {
          setNewScene((prev) => ({
            ...prev,
            industry:
              catData.categories.some((c: AdminCategoryRow) => c.id === prev.industry)
                ? prev.industry
                : catData.categories[0].id,
          }));
        }
      }
      if (Array.isArray(matData.collections)) {
        setCollections(matData.collections);
        onCountChange?.(matData.collections.length);
        setSelectedId((prev) => {
          if (prev && matData.collections.some((c: MaterialCollectionRow) => c.id === prev)) {
            return prev;
          }
          return matData.collections[0]?.id || null;
        });
      }
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const filteredScenes =
    industryFilter === "all"
      ? collections
      : collections.filter((c) => c.industry === industryFilter);

  const activeScene =
    filteredScenes.find((c) => c.id === selectedId) || filteredScenes[0] || null;

  useEffect(() => {
    if (activeScene) {
      setSelectedId(activeScene.id);
      setEditName(activeScene.name);
      setEditDesc(activeScene.description || "");
      setEditRatio((activeScene.defaultAspectRatio as AspectRatioId) || "3:4");
      setEditSummaryZh(activeScene.styleSummaryZh || "");
      setEditDnaEn(activeScene.styleDnaEn || "");
      setEditPromptHint(activeScene.promptHint || "");
      setErrorMsg(null);
    }
  }, [
    activeScene?.id,
    activeScene?.name,
    activeScene?.description,
    activeScene?.defaultAspectRatio,
    activeScene?.styleSummaryZh,
    activeScene?.styleDnaEn,
    activeScene?.promptHint,
  ]);

  // ==================== CATEGORY ACTIONS ====================
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const isEdit = Boolean(editingCatId);
    const res = await fetch("/api/admin/categories", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(isEdit ? { id: editingCatId, ...catForm } : catForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "保存行业类目失败");
      return;
    }
    setCatModalOpen(false);
    setEditingCatId(null);
    onNotify(isEdit ? "已更新行业类目" : "已新增行业类目");
    await loadData();
  };

  const handleToggleCategory = async (cat: AdminCategoryRow) => {
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cat.id, enabled: !cat.enabled }),
    });
    onNotify(cat.enabled ? `已停用「${cat.name}」（前台同步隐藏）` : `已启用「${cat.name}」`);
    await loadData();
  };

  const handleDeleteCategory = async (cat: AdminCategoryRow) => {
    if (
      !window.confirm(
        `确定删除类目「${cat.name}」吗？

删除后该类目及其 ${cat.sceneCount} 个细分场景将从前台和后台列表中隐藏；用户已生成的历史作品会保留，并继续显示原类目名称。`
      )
    ) {
      return;
    }
    await fetch(`/api/admin/categories?id=${cat.id}`, { method: "DELETE" });
    if (industryFilter === cat.id) setIndustryFilter("all");
    onNotify(`已删除类目「${cat.name}」`);
    await loadData();
  };

  // ==================== SCENE ACTIONS ====================
  const handleCreateScene = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/admin/materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newScene),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "创建细分场景失败");
      return;
    }
    setCreateSceneOpen(false);
    setNewScene((prev) => ({
      ...prev,
      name: "",
      description: "",
      promptHint: "",
    }));
    onNotify("已新增细分场景，现在可以上传参考样图并提炼风格");
    await loadData();
    if (data.id) setSelectedId(data.id);
  };

  const handleBatchUpload = async (fileList: FileList | null) => {
    if (!activeScene || !fileList || fileList.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const files = Array.from(fileList).filter((f) => f.type.startsWith("image/")).slice(0, 20);
      const images = await Promise.all(
        files.map(async (f) => ({
          dataUrl: await compressFile(f),
          label: f.name.replace(/\.[^.]+$/, ""),
        }))
      );

      const res = await fetch("/api/admin/materials/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collectionId: activeScene.id, images }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "上传失败");
      onNotify(`成功上传 ${data.count} 张参考样图`);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "上传素材失败");
    } finally {
      setUploading(false);
    }
  };

  const handleTogglePrimary = async (item: MaterialItemRow) => {
    await fetch("/api/admin/materials/items", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, isPrimary: !item.isPrimary }),
    });
    loadData();
  };

  const handleDeleteItem = async (itemId: string) => {
    await fetch(`/api/admin/materials/items?id=${itemId}`, { method: "DELETE" });
    onNotify("已删除该样图");
    loadData();
  };

  const handleDistill = async () => {
    if (!activeScene) return;
    setDistilling(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/materials/distill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collectionId: activeScene.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI 提炼失败");
      onNotify(`已完成 AI 样图风格提炼（基于 ${data.distilledCount} 张样图）并存入数据库`);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "AI 提炼失败");
    } finally {
      setDistilling(false);
    }
  };

  const handleAiResearch = async () => {
    if (!activeScene) return;
    setResearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/materials/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collectionId: activeScene.id,
          extraGuidance: researchGuidance.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI 检索生成规范失败");
      onNotify(
        `已通过「${data.usedModel}」${data.usedWebSearch ? "联网检索+" : ""}生成「${activeScene.name}」规范（推荐画幅 ${data.recommendedAspectRatio}）`
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "AI 检索生成失败");
    } finally {
      setResearching(false);
    }
  };

  const handleSaveSceneEdit = async () => {
    if (!activeScene) return;
    setSavingEdit(true);
    try {
      const res = await fetch("/api/admin/materials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeScene.id,
          name: editName,
          description: editDesc,
          defaultAspectRatio: editRatio,
          styleSummaryZh: editSummaryZh,
          styleDnaEn: editDnaEn,
          promptHint: editPromptHint,
        }),
      });
      if (!res.ok) throw new Error("保存失败");
      onNotify("已保存该细分场景配置与风格规范");
      await loadData();
    } catch {
      setErrorMsg("保存失败");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleSceneFlag = async (
    col: MaterialCollectionRow,
    field: "enabled" | "useNativeReference"
  ) => {
    await fetch("/api/admin/materials", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: col.id, [field]: !col[field] }),
    });
    onNotify("已更新场景状态");
    loadData();
  };

  const handleDeleteScene = async (col: MaterialCollectionRow) => {
    if (!window.confirm(`确定删除细分场景「${col.name}」吗？`)) return;
    await fetch(`/api/admin/materials?id=${col.id}`, { method: "DELETE" });
    onNotify(`已删除场景「${col.name}」`);
    loadData();
  };

  return (
    <div className="space-y-6">
      {/* ==================== SECTION 1: DYNAMIC INDUSTRY CATEGORIES ==================== */}
      <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              一级行业类目（动态控制前台显示与启停）
            </h2>
            <p className="text-xs text-slate-500">
              点击类目可筛选下方细分场景；停用后的类目会自动从官网首页与工作台顶部隐藏
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEditingCatId(null);
                setCatForm({
                  name: "",
                  shortName: "",
                  description: "",
                  icon: "sparkles",
                  sortOrder: (categories.length + 1) * 10,
                });
                setCatModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              <Plus className="h-4 w-4" />
              新增行业类目
            </button>
            <button
              type="button"
              onClick={() => {
                setNewScene((prev) => ({
                  ...prev,
                  industry:
                    industryFilter !== "all"
                      ? industryFilter
                      : categories[0]?.id || "travel",
                }));
                setCreateSceneOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-teal-600 hover:to-sky-600"
            >
              <Plus className="h-4 w-4" />
              新建细分场景
            </button>
          </div>
        </div>

        {/* Category Cards Row */}
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setIndustryFilter("all")}
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
              industryFilter === "all"
                ? "border-teal-500 bg-teal-500 text-white shadow-xs"
                : "border-slate-200 bg-[#f8fcfb] text-slate-600 hover:border-teal-300"
            }`}
          >
            全部类目 ({collections.length})
          </button>

          {categories.map((cat) => {
            const active = industryFilter === cat.id;
            return (
              <div
                key={cat.id}
                onClick={() => setIndustryFilter(cat.id)}
                className={`group flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 transition ${
                  active
                    ? "border-teal-500 bg-teal-50 text-teal-900 shadow-xs"
                    : cat.enabled
                      ? "border-teal-100 bg-white text-slate-700 hover:border-teal-300"
                      : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
              >
                <span className="text-xs font-bold">{cat.name}</span>
                <span className="rounded-full bg-teal-100/70 px-1.5 py-0.5 font-mono text-[10px] text-teal-800">
                  {cat.sceneCount}
                </span>
                {!cat.enabled && (
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-500">
                    已停用
                  </span>
                )}
                <div
                  className="ml-1 flex items-center gap-1 border-l border-slate-200 pl-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setCatForm({
                        name: cat.name,
                        shortName: cat.shortName,
                        description: cat.description,
                        icon: cat.icon,
                        sortOrder: cat.sortOrder,
                      });
                      setCatModalOpen(true);
                    }}
                    title="编辑类目"
                    className="rounded p-1 text-slate-400 hover:bg-teal-100 hover:text-teal-700"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfigCat(cat)}
                    title="参数配置（可用风格 / 画幅 / 模型）"
                    className="rounded p-1 text-slate-400 hover:bg-sky-100 hover:text-sky-700"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleCategory(cat)}
                    title={cat.enabled ? "停用类目" : "启用类目"}
                    className={`rounded p-1 ${
                      cat.enabled
                        ? "text-emerald-600 hover:bg-amber-50 hover:text-amber-600"
                        : "text-slate-400 hover:bg-emerald-50 hover:text-emerald-600"
                    }`}
                  >
                    <Power className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat)}
                    title="删除类目"
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ==================== SECTION 2: SCENES & MATERIAL LIBRARY ==================== */}
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-teal-500" />
        </div>
      ) : filteredScenes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-teal-100 bg-white py-16 text-center shadow-xs">
          <FolderOpen className="h-12 w-12 text-teal-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">该类目下暂无细分场景</h3>
          <p className="mt-1 text-xs text-slate-500">
            点击上方「新建细分场景」添加一个场景并上传样图即可驱动前台出图
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left: Scenes List */}
          <div className="space-y-2.5 xl:col-span-4">
            {filteredScenes.map((scene) => {
              const isSelected = scene.id === activeScene?.id;
              const parentCat = catMap.get(scene.industry);
              return (
                <div
                  key={scene.id}
                  onClick={() => setSelectedId(scene.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    isSelected
                      ? "border-teal-400 bg-gradient-to-r from-teal-50 to-sky-50/70 shadow-sm"
                      : "border-teal-100 bg-white hover:border-teal-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="shrink-0 rounded bg-teal-100/80 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                          {parentCat?.shortName || scene.industry}
                        </span>
                        <span className="truncate text-sm font-bold text-slate-900">
                          {scene.name}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                        {scene.description || "暂无简介"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        scene.enabled
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {scene.enabled ? "已启用" : "已停用"}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>样图：{scene.items.length} 张</span>
                    {scene.styleDnaEn ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        已提炼素材规范
                      </span>
                    ) : (
                      <span className="text-slate-400">标准提示词模式</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Active Scene Editor & Material Uploader */}
          {activeScene && (
            <div className="space-y-6 xl:col-span-8">
              {/* Basic Scene Config */}
              <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-slate-900">
                    细分场景基础配置：{activeScene.name}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleSceneFlag(activeScene, "enabled")}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300"
                    >
                      {activeScene.enabled ? "停用该场景" : "启用该场景"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteScene(activeScene)}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                    >
                      删除场景
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600">场景名称</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-sm outline-none focus:border-teal-400 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">默认画幅</label>
                    <select
                      value={editRatio}
                      onChange={(e) => setEditRatio(e.target.value as AspectRatioId)}
                      className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 font-mono text-sm outline-none focus:border-teal-400 focus:bg-white"
                    >
                      {ASPECT_RATIOS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label} ({r.hint})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-medium text-slate-600">场景简介</label>
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-xs outline-none focus:border-teal-400 focus:bg-white"
                    />
                  </div>
                </div>

                {/* Native Reference Switch */}
                <div className="mt-4 flex items-center justify-between rounded-2xl border border-sky-100 bg-[#f6fbfa] px-4 py-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-800">
                      预留：启用原生垫图参考（Image-to-Image）
                    </div>
                    <div className="text-[11px] text-slate-500">
                      当前默认走「AI 预提炼风格规范」，省 Token 速度快；此开关预留给原生垫图通道。
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSceneFlag(activeScene, "useNativeReference")}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      activeScene.useNativeReference ? "bg-sky-500" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                        activeScene.useNativeReference ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              <AdminSceneTemplateEditor
                key={`${activeScene.id}:${templateVersion}`}
                scene={activeScene}
                onSaved={async () => {
                  onNotify(`已保存「${activeScene.name}」的表单与提示词模板`);
                  await loadData();
                  setTemplateVersion((v) => v + 1);
                }}
              />

              {/* Sample Images Upload & Grid */}
              <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      参考样图库（{activeScene.items.length} 张）
                    </h3>
                    <p className="text-xs text-slate-500">
                      标星（★）的样图在 AI 提炼时优先级最高（最多精选 6 张代表图）
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImagePlus className="h-4 w-4 text-teal-600" />
                    )}
                    批量上传样图
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleBatchUpload(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </div>

                {activeScene.items.length === 0 ? (
                  <div
                    onClick={() => fileRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-teal-200 bg-[#f7fbfa] py-10 text-center transition hover:border-teal-400"
                  >
                    <ImagePlus className="h-7 w-7 text-teal-400" />
                    <span className="mt-2 text-xs font-medium text-teal-700">
                      点击上传该细分场景的参考样图（不上传也可正常按默认提示词出图）
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                    {activeScene.items.map((item) => (
                      <div
                        key={item.id}
                        className={`group relative aspect-[3/4] overflow-hidden rounded-xl border-2 bg-slate-100 ${
                          item.isPrimary ? "border-amber-400 shadow-sm" : "border-teal-100"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.url}
                          alt={item.label}
                          className="h-full w-full object-cover"
                        />
                        {item.isPrimary && (
                          <span className="absolute top-1.5 left-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            主参考
                          </span>
                        )}
                        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-900/75 to-transparent p-2 opacity-0 transition group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => handleTogglePrimary(item)}
                            className="rounded bg-white/20 p-1 text-white backdrop-blur hover:bg-amber-400"
                            title="设为主参考图"
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                item.isPrimary ? "fill-amber-300 text-amber-300" : ""
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="rounded bg-white/20 p-1 text-white backdrop-blur hover:bg-rose-500"
                            title="删除样图"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* AI Distill & AI Web-Research Style DNA Section */}
              <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-800">
                        AI 预提炼风格规范（存入数据库，前台零额外 Token 复用）
                      </h3>
                      {configuredResearchModel && (
                        <span className="rounded-md bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-700">
                          指定模型: {configuredResearchModel}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activeScene.lastDistilledAt
                        ? `上次更新：${new Date(activeScene.lastDistilledAt).toLocaleString("zh-CN")}`
                        : "支持「从样图提炼」或「无需样图 · AI 检索自动生成」，一次存入数据库永久复用"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={researching || distilling}
                      onClick={handleAiResearch}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-800 transition hover:bg-sky-100 disabled:opacity-50"
                      title="无需上传样图，AI 自动联网/按行业知识生成该细分场景的商业视觉规范"
                    >
                      {researching ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>AI 检索生成中...</span>
                        </>
                      ) : (
                        <>
                          <Globe className="h-4 w-4 text-sky-600" />
                          <span>AI 检索自动生成规范</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={distilling || researching || activeScene.items.length === 0}
                      onClick={handleDistill}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-teal-500/20 hover:from-teal-600 hover:to-sky-600 disabled:opacity-50"
                      title="基于上方已上传的参考样图提取视觉基因"
                    >
                      {distilling ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>样图提炼中...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          <span>从样图提炼规范</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Optional Extra Guidance for AI Web-Research */}
                <div className="mb-4 rounded-2xl border border-sky-100 bg-[#f6fbfd] p-3">
                  <label className="mb-1 block text-[11px] font-semibold text-sky-800">
                    AI 检索补充要求（可选，点「AI 检索自动生成规范」时生效）
                  </label>
                  <input
                    type="text"
                    value={researchGuidance}
                    onChange={(e) => setResearchGuidance(e.target.value)}
                    placeholder="例：面向欧美 Facebook 信息流高点击率广告，主体突出，底部预留 CTA 按钮与促销文案留白"
                    className="w-full rounded-xl border border-sky-200/80 bg-white px-3 py-2 text-xs text-slate-700 placeholder-slate-400 outline-none focus:border-teal-400"
                  />
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      中文视觉规范总结
                    </label>
                    <textarea
                      rows={2}
                      value={editSummaryZh}
                      onChange={(e) => setEditSummaryZh(e.target.value)}
                      placeholder="提炼后自动生成，也可手动微调..."
                      className="w-full resize-none rounded-xl border border-slate-200 bg-[#f8fcfb] p-3 text-xs leading-relaxed outline-none focus:border-teal-400 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      英文生图风格基因（Style DNA）
                    </label>
                    <textarea
                      rows={4}
                      value={editDnaEn}
                      onChange={(e) => setEditDnaEn(e.target.value)}
                      placeholder="提炼后自动生成精准英文视觉与版式规范..."
                      className="w-full resize-none rounded-xl border border-slate-200 bg-[#f8fcfb] p-3 font-mono text-xs leading-relaxed outline-none focus:border-teal-400 focus:bg-white"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={handleSaveSceneEdit}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                    >
                      {savingEdit ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      保存场景与规范修改
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT CATEGORY ==================== */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveCategory}
            className="w-full max-w-md space-y-4 rounded-3xl border border-teal-100 bg-white p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingCatId ? "编辑行业类目" : "新增一级行业类目"}
              </h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">类目全称</label>
                <input
                  type="text"
                  required
                  placeholder="例：餐饮美食"
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">简称（筛选用）</label>
                <input
                  type="text"
                  placeholder="例：餐饮"
                  value={catForm.shortName}
                  onChange={(e) => setCatForm({ ...catForm, shortName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">类目简介</label>
              <input
                type="text"
                placeholder="例：菜单大片、外卖主图、探店宣传海报"
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">图标风格</label>
                <select
                  value={catForm.icon}
                  onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
                >
                  {ICON_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">排序（越小越靠前）</label>
                <input
                  type="number"
                  value={catForm.sortOrder}
                  onChange={(e) =>
                    setCatForm({ ...catForm, sortOrder: Number(e.target.value) || 10 })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 font-mono text-sm outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-xl px-4 py-2.5 text-sm text-slate-500 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
              >
                保存类目
              </button>
            </div>
          </form>
        </div>
      )}

      {configCat && (
        <AdminCategoryConfigModal
          category={configCat}
          onClose={() => setConfigCat(null)}
          onSaved={async () => {
            onNotify(`已保存「${configCat.name}」的参数配置`);
            setConfigCat(null);
            await loadData();
          }}
        />
      )}

      {/* ==================== MODAL: CREATE SCENE ==================== */}
      {createSceneOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateScene}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-teal-100 bg-white p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">新建行业细分场景</h3>
              <button
                type="button"
                onClick={() => setCreateSceneOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">所属行业类目</label>
                <select
                  value={newScene.industry}
                  onChange={(e) => setNewScene({ ...newScene, industry: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">默认推荐画幅</label>
                <select
                  value={newScene.defaultAspectRatio}
                  onChange={(e) =>
                    setNewScene({
                      ...newScene,
                      defaultAspectRatio: e.target.value as AspectRatioId,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2.5 font-mono text-sm outline-none focus:border-teal-400"
                >
                  {ASPECT_RATIOS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label} ({r.hint})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                细分场景名称（前台下拉框直接展示）
              </label>
              <input
                type="text"
                required
                placeholder="例：旅游攻略线路图"
                value={newScene.name}
                onChange={(e) => setNewScene({ ...newScene, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 text-sm outline-none focus:border-teal-400 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">场景简介</label>
              <input
                type="text"
                placeholder="例：适合多日游路线规划、景点节点串联与小红书行程攻略图"
                value={newScene.description}
                onChange={(e) => setNewScene({ ...newScene, description: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 text-sm outline-none focus:border-teal-400 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                提炼指引 / 提示占位说明（可选）
              </label>
              <textarea
                rows={2}
                placeholder="例：输入目的地与天数路线，如桂林4天3晚..."
                value={newScene.promptHint}
                onChange={(e) => setNewScene({ ...newScene, promptHint: e.target.value })}
                className="w-full resize-none rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2 text-xs outline-none focus:border-teal-400 focus:bg-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateSceneOpen(false)}
                className="rounded-xl px-4 py-2.5 text-sm text-slate-500 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
              >
                创建场景
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
