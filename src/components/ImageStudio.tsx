"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Briefcase,
  Camera,
  CheckCircle2,
  Coins,
  Compass,
  Cpu,
  GraduationCap,
  Grid3X3,
  Home,
  Image as ImageIcon,
  Layers,
  ListChecks,
  Loader2,
  LogIn,
  LogOut,
  Palette,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Utensils,
  Wand2,
} from "lucide-react";
import type {
  AspectRatioId,
  GeneratedImageRecord,
  GenerationTaskRecord,
  IndustryCategory,
  IndustryField,
  IndustryPreset,
  LayoutRegion,
  QualityLevel,
  StudioMode,
} from "@/types/studio";
import { db } from "@/lib/db";
import { BUILTIN_PRESETS } from "@/lib/templates";
import { compileProPrompt, compilePrompt } from "@/lib/prompt-compiler";
import { compileLayoutPrompt, LAYOUT_PRESETS, type LayoutPreset } from "@/lib/layout-presets";
import { type ClientUser, type PublicSettings } from "./AuthModal";
import { BillingModal } from "./BillingModal";
import { IndustryForm } from "./IndustryForm";
import { ProLayoutCanvas } from "./ProLayoutCanvas";
import { ReferenceStylePanel } from "./ReferenceStylePanel";
import { ParameterPanel } from "./ParameterPanel";
import { GalleryGrid } from "./GalleryGrid";
import { TaskListPanel } from "./TaskListPanel";
import { ImageLightbox } from "./ImageLightbox";

interface PublicModelPricing {
  id: string;
  displayName: string;
  modelId: string;
  priceStandard: number;
  priceHd: number;
  priceUltra: number;
  channelName: string;
}

interface CatalogScene {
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
  fields: IndustryField[] | null;
  promptTemplate: string;
  itemCount: number;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "shopping-bag": ShoppingBag,
  "trending-up": TrendingUp,
  palette: Palette,
  compass: Compass,
  sparkles: Sparkles,
  utensils: Utensils,
  home: Home,
  camera: Camera,
  briefcase: Briefcase,
  "graduation-cap": GraduationCap,
};

function getCategoryIcon(iconName: string) {
  return ICON_MAP[iconName] || Sparkles;
}

function catalogSceneToPreset(s: CatalogScene): IndustryPreset {
  const defaultFields: IndustryField[] = [
    {
      key: "subject",
      label: "画面核心主题 / 内容要求",
      type: "textarea",
      placeholder:
        s.promptHint ||
        `输入你要生成的「${s.name}」具体内容与需求...`,
      required: true,
    },
    {
      key: "extra",
      label: "补充细节（可选）",
      type: "text",
      placeholder: "例：色调更清新、留白区域清晰、不要多余杂物",
    },
  ];

  return {
    id: s.id,
    industry: s.industry,
    name: s.name,
    description: s.description,
    defaultAspectRatio: s.defaultAspectRatio || "3:4",
    defaultStyleId: s.defaultStyleId || "none",
    defaultQuality: "hd",
    fields: Array.isArray(s.fields) && s.fields.length > 0 ? s.fields : defaultFields,
    promptTemplate:
      s.promptTemplate || `Create a commercial visual for "${s.name}": {{subject}}. {{extra}}`,
    learnedStylePrompt: s.styleDnaEn || undefined,
    isMaterialLibrary: Boolean(s.styleDnaEn || s.itemCount > 0),
    materialItemCount: s.itemCount,
    materialSummaryZh: s.styleSummaryZh || undefined,
  };
}

export function ImageStudio() {
  const router = useRouter();
  // Multi-user Auth, Credits & Public Models State
  const [user, setUser] = useState<ClientUser | null>(null);
  const [publicSettings, setPublicSettings] = useState<PublicSettings>({
    allowRegister: true,
    creditsPerYuan: 10,
    registerBonusCredits: 20,
    siteName: "PrismCraft Studio",
    rechargeNotice: "",
  });
  const [models, setModels] = useState<PublicModelPricing[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>("");
  const [billingModalOpen, setBillingModalOpen] = useState(false);

  // Dynamic Categories, Scenes & Layout Presets State (driven 100% by Admin DB)
  const [categories, setCategories] = useState<IndustryCategory[]>([]);
  const [catalogScenes, setCatalogScenes] = useState<CatalogScene[]>([]);
  const [dynamicLayoutPresets, setDynamicLayoutPresets] = useState<LayoutPreset[]>(LAYOUT_PRESETS);
  const [studioMode, setStudioMode] = useState<StudioMode>("standard");
  const [industry, setIndustry] = useState<string>("travel");
  const [customPresets, setCustomPresets] = useState<IndustryPreset[]>([]);
  const [activePresetId, setActivePresetId] = useState<string>("");
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});

  // Pro Mode WYSIWYG Layout State
  const [proSceneSummary, setProSceneSummary] = useState<string>(
    LAYOUT_PRESETS[0].sceneHint
  );
  const [proRegions, setProRegions] = useState<LayoutRegion[]>(() =>
    LAYOUT_PRESETS[0].regions.map((r, i) => ({ ...r, id: `init-reg-${i}` }))
  );

  // Generation Parameters
  const [aspectRatio, setAspectRatio] = useState<AspectRatioId>("3:4");
  const [quality, setQuality] = useState<QualityLevel>("hd");
  const [styleId, setStyleId] = useState<string>("editorial-lifestyle");
  const [count, setCount] = useState<number>(1);
  const [negativePrompt, setNegativePrompt] = useState<string>("");
  const [enhancePrompt, setEnhancePrompt] = useState<boolean>(false);
  const [learnedStylePrompt, setLearnedStylePrompt] = useState<string>("");
  const [learnedSummaryZh, setLearnedSummaryZh] = useState<string>("");

  // Gallery, Async Tasks & Runtime State
  const [rightTab, setRightTab] = useState<"gallery" | "tasks">("gallery");
  const [records, setRecords] = useState<GeneratedImageRecord[]>([]);
  const [tasks, setTasks] = useState<GenerationTaskRecord[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [previewRecord, setPreviewRecord] = useState<GeneratedImageRecord | null>(null);

  // Strictly isolate records, tasks, and layout presets to the active top-level industry category!
  const categoryRecords = useMemo(
    () => records.filter((r) => r.industry === industry),
    [records, industry]
  );

  const categoryTasks = useMemo(
    () => tasks.filter((t) => t.industry === industry),
    [tasks, industry]
  );

  const categoryLayoutPresets = useMemo(
    () => dynamicLayoutPresets.filter((lp) => !lp.industry || lp.industry === industry),
    [dynamicLayoutPresets, industry]
  );

  const runningTasksCount = useMemo(
    () => tasks.filter((t) => t.status === "PENDING" || t.status === "RUNNING").length,
    [tasks]
  );

  const categoryRunningTasksCount = useMemo(
    () => categoryTasks.filter((t) => t.status === "PENDING" || t.status === "RUNNING").length,
    [categoryTasks]
  );

  const runningPendingImagesInCurrentIndustry = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            (t.status === "PENDING" || t.status === "RUNNING") &&
            t.industry === industry
        )
        .reduce((sum, t) => sum + t.requestedCount, 0),
    [tasks, industry]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }, []);

  const loadUserAssets = useCallback(async () => {
    try {
      const res = await fetch("/api/assets");
      if (res.ok) {
        const data = await res.json();
        setRecords(data.records || []);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadUserTasks = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks");
      if (res.ok) {
        const data = await res.json();
        if (typeof data.credits === "number") {
          setUser((prev) => (prev ? { ...prev, credits: data.credits } : prev));
        }
        if (Array.isArray(data.tasks)) {
          setTasks(data.tasks);
          return data.tasks as GenerationTaskRecord[];
        }
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  const applyPresetDefaults = useCallback((preset: IndustryPreset) => {
    setActivePresetId(preset.id);
    setAspectRatio(preset.defaultAspectRatio);
    setStyleId(preset.defaultStyleId);
    setQuality(preset.defaultQuality);
    if (!preset.isMaterialLibrary) {
      setLearnedStylePrompt(preset.learnedStylePrompt || "");
      setLearnedSummaryZh(
        preset.learnedStylePrompt ? "已加载该自定义模板保存的样图风格基因" : ""
      );
    }

    const defaults: Record<string, string> = {};
    preset.fields.forEach((f) => {
      if (f.defaultValue) defaults[f.key] = f.defaultValue;
    });
    setFieldValues(defaults);
  }, []);

  // Bootstrap auth, models, dynamic catalog, custom presets, and user assets
  useEffect(() => {
    const bootstrap = async () => {
      try {
        const [meRes, modelsRes, catalogRes, presets] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/models"),
          fetch("/api/catalog"),
          db.customPresets.toArray().catch(() => [] as IndustryPreset[]),
        ]);

        const meData = await meRes.json();
        const modelsData = await modelsRes.json();
        const catalogData = await catalogRes.json();

        if (meData.publicSettings) setPublicSettings(meData.publicSettings);
        if (meData.user) {
          setUser(meData.user);
          loadUserAssets();
          loadUserTasks();
        }
        if (Array.isArray(modelsData.models)) {
          setModels(modelsData.models);
          if (modelsData.models[0]) {
            setSelectedModelId(modelsData.models[0].id);
          }
        }
        setCustomPresets(presets);

        const loadedCats: IndustryCategory[] = Array.isArray(catalogData.categories)
          ? catalogData.categories
          : [];
        const loadedScenes: CatalogScene[] = Array.isArray(catalogData.scenes)
          ? catalogData.scenes
          : [];

        setCategories(loadedCats);
        setCatalogScenes(loadedScenes);
        if (Array.isArray(catalogData.layoutPresets) && catalogData.layoutPresets.length > 0) {
          setDynamicLayoutPresets(catalogData.layoutPresets);
        }

        if (loadedCats.length > 0) {
          const initialCat = loadedCats[0].id;
          setIndustry(initialCat);
          const firstScene = loadedScenes.find((s) => s.industry === initialCat);
          if (firstScene) {
            applyPresetDefaults(catalogSceneToPreset(firstScene));
          }
        }
      } catch (err) {
        console.error("Bootstrap error:", err);
      }
    };
    bootstrap();
  }, [loadUserAssets, loadUserTasks, applyPresetDefaults]);

  // Smart background polling: only polls /api/tasks while there are active RUNNING/PENDING tasks
  const prevRunningRef = React.useRef<number>(0);
  useEffect(() => {
    if (runningTasksCount < prevRunningRef.current) {
      // At least one running task just finished! Refresh gallery assets immediately.
      loadUserAssets();
    }
    prevRunningRef.current = runningTasksCount;

    if (runningTasksCount === 0) return;

    const timer = setInterval(() => {
      loadUserTasks();
    }, 2500);

    return () => clearInterval(timer);
  }, [runningTasksCount, loadUserTasks, loadUserAssets]);

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) || models[0] || null,
    [models, selectedModelId]
  );

  const unitCreditCost = useMemo(() => {
    if (!selectedModel) return 0;
    if (quality === "standard") return selectedModel.priceStandard;
    if (quality === "ultra") return selectedModel.priceUltra;
    return selectedModel.priceHd;
  }, [selectedModel, quality]);

  const totalCreditCost = unitCreditCost * count;

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === industry) || categories[0] || null,
    [categories, industry]
  );

  const industryPresets = useMemo<IndustryPreset[]>(() => {
    const fromDb = catalogScenes
      .filter((s) => s.industry === industry)
      .map(catalogSceneToPreset);
    const fromCustom = customPresets.filter((p) => p.industry === industry);
    return [...fromDb, ...fromCustom];
  }, [catalogScenes, customPresets, industry]);

  const activePreset = useMemo<IndustryPreset>(() => {
    return (
      industryPresets.find((p) => p.id === activePresetId) ||
      industryPresets[0] ||
      BUILTIN_PRESETS[BUILTIN_PRESETS.length - 1]
    );
  }, [industryPresets, activePresetId]);

  const handleSwitchIndustry = (nextIndustry: string) => {
    setIndustry(nextIndustry);
    const dbScenes = catalogScenes
      .filter((s) => s.industry === nextIndustry)
      .map(catalogSceneToPreset);
    const customList = customPresets.filter((p) => p.industry === nextIndustry);
    const combined = [...dbScenes, ...customList];

    if (studioMode === "standard") {
      if (combined[0]) {
        applyPresetDefaults(combined[0]);
      }
    } else {
      // In Pro Mode, only keep activePresetId synced silently without overwriting aspectRatio/styleId
      if (combined[0]) {
        setActivePresetId(combined[0].id);
      }
    }

    const matchedLayout =
      dynamicLayoutPresets.find((lp) => lp.industry === nextIndustry) ||
      dynamicLayoutPresets.find((lp) => !lp.industry);
    if (matchedLayout) {
      const now = Date.now();
      setProSceneSummary(matchedLayout.sceneHint);
      setProRegions(
        matchedLayout.regions.map((r, idx) => ({ ...r, id: `reg-${now}-${idx}` }))
      );
      if (studioMode === "pro" && matchedLayout.aspectRatio) {
        setAspectRatio(matchedLayout.aspectRatio);
      }
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setRecords([]);
    router.push("/");
  };

  const handleSaveCustomPreset = async (name: string) => {
    const newPreset: IndustryPreset = {
      ...activePreset,
      id: `custom-${Date.now()}`,
      name,
      description: `基于「${activePreset.name}」保存的自定义行业模板`,
      defaultAspectRatio: aspectRatio,
      defaultStyleId: styleId,
      defaultQuality: quality,
      fields: activePreset.fields.map((f) => ({
        ...f,
        defaultValue: fieldValues[f.key] ?? f.defaultValue ?? "",
      })),
      learnedStylePrompt: learnedStylePrompt.trim() || activePreset.learnedStylePrompt || undefined,
      isCustom: true,
      isMaterialLibrary: false,
    };
    await db.customPresets.put(newPreset);
    setCustomPresets((prev) => [...prev, newPreset]);
    setActivePresetId(newPreset.id);
    showToast(`已保存自定义模板「${name}」`);
  };

  const handleDeleteCustomPreset = async (id: string) => {
    await db.customPresets.delete(id);
    const remaining = customPresets.filter((p) => p.id !== id);
    setCustomPresets(remaining);
    if (activePresetId === id) {
      const dbScenes = catalogScenes
        .filter((s) => s.industry === industry)
        .map(catalogSceneToPreset);
      const list = [...dbScenes, ...remaining.filter((p) => p.industry === industry)];
      if (list[0]) applyPresetDefaults(list[0]);
    }
    showToast("已删除自定义模板");
  };

  // Priority 1: User's own uploaded reference image style DNA
  // Priority 2 (Standard Mode ONLY): Selected backend Material Library pre-distilled style DNA
  const activeMaterialDna =
    studioMode === "standard" && activePreset.isMaterialLibrary
      ? activePreset.learnedStylePrompt || ""
      : "";
  const effectiveStyleDna = learnedStylePrompt.trim() || activeMaterialDna;
  const styleSourceLabel = learnedStylePrompt.trim()
    ? "优先使用：你的自定义参考图风格"
    : activeMaterialDna
      ? `已自动匹配素材库「${activePreset.name}」规范（免额外识图费）`
      : null;

  const { rawPrompt, compiledPrompt } = useMemo(() => {
    if (studioMode === "pro") {
      const { rawPrompt: proRaw, compiledSpatialText } = compileLayoutPrompt(
        proSceneSummary,
        proRegions,
        aspectRatio
      );
      return {
        rawPrompt: proRaw,
        compiledPrompt: compileProPrompt(
          compiledSpatialText,
          styleId,
          negativePrompt,
          effectiveStyleDna
        ),
      };
    }

    return compilePrompt(
      activePreset,
      fieldValues,
      styleId,
      negativePrompt,
      effectiveStyleDna
    );
  }, [
    studioMode,
    proSceneSummary,
    proRegions,
    aspectRatio,
    activePreset,
    fieldValues,
    styleId,
    negativePrompt,
    effectiveStyleDna,
  ]);

  const handleGenerate = async () => {
    setErrorBanner(null);

    if (!user) {
      router.push("/login");
      return;
    }

    if (!selectedModel) {
      setErrorBanner("当前没有可用的生图模型，请联系管理员在后台配置 API 渠道与模型定价");
      return;
    }

    if (user.credits < totalCreditCost) {
      setErrorBanner(
        `积分余额不足（本次需要 ${totalCreditCost} 积分，当前剩余 ${user.credits} 积分），请先充值`
      );
      setBillingModalOpen(true);
      return;
    }

    if (studioMode === "pro") {
      const hasValidRegion = proRegions.some((r) => r.content.trim().length > 0);
      if (!hasValidRegion && !proSceneSummary.trim()) {
        setErrorBanner("请在专业画板中至少添加一个区域框并填写画面内容");
        return;
      }
    } else {
      const missingRequired = activePreset.fields.find(
        (f) => f.required && !fieldValues[f.key]?.trim()
      );
      if (missingRequired) {
        setErrorBanner(`请先填写必填项「${missingRequired.label}」`);
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelPricingId: selectedModel.id,
          prompt: compiledPrompt,
          rawPrompt,
          negativePrompt,
          aspectRatio,
          quality,
          count,
          industry,
          presetId: studioMode === "pro" ? "pro-layout" : activePreset.id,
          presetName: studioMode === "pro" ? "专业构图画板" : activePreset.name,
          styleId,
          fieldValues:
            studioMode === "pro"
              ? { _proSceneSummary: proSceneSummary }
              : fieldValues,
          mode: studioMode,
          layoutRegions: studioMode === "pro" ? proRegions : undefined,
          enhancePrompt,
        }),
      });

      const data = await res.json();

      if (typeof data.credits === "number") {
        setUser((prev) => (prev ? { ...prev, credits: data.credits } : prev));
      }

      if (res.status === 402) {
        setBillingModalOpen(true);
        throw new Error(data.error || "积分余额不足，请先充值");
      }

      if (!res.ok || !data.task) {
        throw new Error(data.error || "创建生图任务失败");
      }

      setTasks((prev) => [data.task as GenerationTaskRecord, ...prev]);
      showToast(
        `任务已加入队列（预扣 ${totalCreditCost} 积分），你可以继续发起新任务！`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "提交任务发生未知错误");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleFavorite = async (id: string) => {
    const target = records.find((r) => r.id === id);
    if (!target) return;
    const nextFav = !target.favorite;
    await fetch("/api/assets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, favorite: nextFav }),
    });
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, favorite: nextFav } : r))
    );
    if (previewRecord?.id === id) {
      setPreviewRecord({ ...previewRecord, favorite: nextFav });
    }
  };

  const handleDeleteRecord = async (id: string) => {
    await fetch(`/api/assets?id=${id}`, { method: "DELETE" });
    setRecords((prev) => prev.filter((r) => r.id !== id));
    showToast("已删除该条生成记录");
  };

  const handleRemix = (record: GeneratedImageRecord) => {
    setIndustry(record.industry);
    if (record.mode === "pro" && record.layoutRegions && record.layoutRegions.length > 0) {
      setStudioMode("pro");
      setProRegions(record.layoutRegions.map((r) => ({ ...r })));
      if (typeof record.fieldValues?._proSceneSummary === "string") {
        setProSceneSummary(record.fieldValues._proSceneSummary);
      }
    } else {
      setStudioMode("standard");
      setActivePresetId(record.presetId);
      setFieldValues({ ...record.fieldValues });
    }
    setAspectRatio(record.aspectRatio);
    setQuality(record.quality);
    setStyleId(record.styleId);
    setNegativePrompt(record.negativePrompt || "");
    showToast("已一键回填该作品的全部参数与构图");
  };

  const handleDownloadSingle = (record: GeneratedImageRecord) => {
    const a = document.createElement("a");
    a.href = record.dataUrl;
    a.download = `prismcraft_${record.industry}_${record.aspectRatio.replace(":", "x")}_${record.id.slice(-6)}.png`;
    a.click();
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f3f9f8] text-slate-800">
      {/* Top Navigation Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-teal-100/90 bg-white/90 px-4 backdrop-blur-md lg:px-6">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-sky-500 shadow-md shadow-teal-500/20">
            <Layers className="h-4 w-4 text-white" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold tracking-tight text-slate-800">
              {publicSettings.siteName}
            </span>
            <span className="hidden rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-medium text-teal-700 xl:inline-block">
              多行业 AI 视觉平台
            </span>
          </div>
        </Link>

        {/* Center Dynamic Industry Switcher */}
        <nav className="hidden max-w-[54vw] items-center gap-1 overflow-x-auto rounded-xl border border-teal-100 bg-[#f3f9f8] p-1 md:flex">
          {categories.map((cat) => {
            const active = industry === cat.id;
            const Icon = getCategoryIcon(cat.icon);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSwitchIndustry(cat.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-gradient-to-r from-teal-500 to-sky-500 text-white shadow-xs"
                    : "text-slate-600 hover:bg-white hover:text-teal-700"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {cat.name}
              </button>
            );
          })}
        </nav>

        {/* Right User, Credits & Admin */}
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => setBillingModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100/80"
                title="查看账单与充值"
              >
                <Coins className="h-3.5 w-3.5 text-teal-600" />
                <span className="font-mono">{user.credits}</span>
                <span className="hidden text-[11px] font-normal text-teal-600 sm:inline">
                  积分 · 充值
                </span>
              </button>

              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-100/80"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">管理后台</span>
                </Link>
              )}

              <div className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 lg:flex">
                <span className="max-w-[90px] truncate font-medium">{user.username}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-rose-500"
                  title="退出登录"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-teal-600 hover:to-sky-600"
            >
              <LogIn className="h-3.5 w-3.5" />
              登录 / 注册
            </Link>
          )}
        </div>
      </header>

      {/* Mobile Dynamic Industry Switcher */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-teal-100 bg-white px-4 py-2 md:hidden">
        {categories.map((cat) => {
          const active = industry === cat.id;
          const Icon = getCategoryIcon(cat.icon);
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleSwitchIndustry(cat.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active ? "bg-teal-500 text-white" : "bg-teal-50/60 text-slate-600"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {cat.shortName}
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left Sidebar */}
        <aside className="flex w-full shrink-0 flex-col border-b border-teal-100/90 bg-[#f7fbfa] lg:w-[410px] lg:border-r lg:border-b-0 xl:w-[440px]">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 lg:p-5">
            {/* Industry Banner & Standard/Pro Mode Switcher */}
            <div className="space-y-3">
              <div>
                <h1 className="text-sm font-semibold text-slate-800">
                  {activeCategory?.name || "AI 图像创作"}
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  {activeCategory?.description || "选择行业场景与模型参数开始生成"}
                </p>
              </div>

              {/* Mode Segmented Toggle */}
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-teal-200/80 bg-[#edf6f5] p-1">
                <button
                  type="button"
                  onClick={() => setStudioMode("standard")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    studioMode === "standard"
                      ? "bg-white text-teal-800 shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-teal-500" />
                  普通模式（模板表单）
                </button>
                <button
                  type="button"
                  onClick={() => setStudioMode("pro")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    studioMode === "pro"
                      ? "bg-gradient-to-r from-teal-500 to-sky-500 text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  专业模式（画板构图）
                </button>
              </div>
            </div>

            {/* Priced Model Selector */}
            <div className="rounded-2xl border border-teal-100/90 bg-white p-4 shadow-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Cpu className="h-3.5 w-3.5 text-sky-500" />
                  生图模型与单价
                </span>
                {selectedModel && (
                  <span className="font-mono text-[11px] font-semibold text-teal-600">
                    {unitCreditCost} 积分/张
                  </span>
                )}
              </div>

              {models.length === 0 ? (
                <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-800">
                  管理员尚未上架生图模型。
                  {user?.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      className="ml-1 font-semibold text-teal-700 underline hover:text-teal-800"
                    >
                      去后台配置 API 渠道与定价 →
                    </Link>
                  )}
                </div>
              ) : (
                <select
                  value={selectedModel?.id || ""}
                  onChange={(e) => setSelectedModelId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-teal-400 focus:bg-white"
                >
                  {models.map((m) => {
                    const price =
                      quality === "standard"
                        ? m.priceStandard
                        : quality === "ultra"
                          ? m.priceUltra
                          : m.priceHd;
                    return (
                      <option key={m.id} value={m.id}>
                        {m.displayName}（{price} 积分/张）
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            {studioMode === "standard" ? (
              industryPresets.length > 0 ? (
                <IndustryForm
                  presets={industryPresets}
                  activePreset={activePreset}
                  fieldValues={fieldValues}
                  onSelectPreset={applyPresetDefaults}
                  onChangeField={(key, value) =>
                    setFieldValues((prev) => ({ ...prev, [key]: value }))
                  }
                  onSaveCustomPreset={handleSaveCustomPreset}
                  onDeleteCustomPreset={handleDeleteCustomPreset}
                />
              ) : (
                <div className="rounded-2xl border border-dashed border-teal-200 bg-white p-5 text-center text-xs text-slate-500">
                  该行业类目下暂未启用细分场景，请切换其他类目或在后台添加场景。
                </div>
              )
            ) : (
              <ProLayoutCanvas
                aspectRatio={aspectRatio}
                sceneSummary={proSceneSummary}
                regions={proRegions}
                presets={categoryLayoutPresets}
                onChangeAspectRatio={setAspectRatio}
                onChangeSceneSummary={setProSceneSummary}
                onChangeRegions={setProRegions}
              />
            )}

            {styleSourceLabel && (
              <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-800">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <div>
                  <div className="font-semibold">{styleSourceLabel}</div>
                  {!learnedStylePrompt.trim() && activePreset.materialSummaryZh && (
                    <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-700/90">
                      {activePreset.materialSummaryZh}
                    </p>
                  )}
                </div>
              </div>
            )}

            <ReferenceStylePanel
              isLoggedIn={Boolean(user)}
              industryLabel={activeCategory?.name || industry}
              learnedStylePrompt={learnedStylePrompt}
              learnedSummaryZh={learnedSummaryZh}
              onChangeLearnedStyle={(stylePrompt, summaryZh) => {
                setLearnedStylePrompt(stylePrompt);
                setLearnedSummaryZh(summaryZh);
              }}
              onRequireLogin={() => router.push("/login")}
            />

            <ParameterPanel
              hideAspectRatio={studioMode === "pro"}
              aspectRatio={aspectRatio}
              quality={quality}
              styleId={styleId}
              count={count}
              negativePrompt={negativePrompt}
              enhancePrompt={enhancePrompt}
              compiledPromptPreview={compiledPrompt}
              onChangeAspectRatio={setAspectRatio}
              onChangeQuality={setQuality}
              onChangeStyle={setStyleId}
              onChangeCount={setCount}
              onChangeNegativePrompt={setNegativePrompt}
              onChangeEnhancePrompt={setEnhancePrompt}
            />
          </div>

          {/* Sticky Generate Footer */}
          <div className="border-t border-teal-100/90 bg-white/95 p-4 backdrop-blur-sm">
            {errorBanner && (
              <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span className="flex-1 leading-relaxed">{errorBanner}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-500/25 transition hover:from-teal-600 hover:to-sky-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>正在创建任务...</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" />
                  <span>
                    立即生成 {count > 1 ? `(${count} 张)` : "单图"} ·{" "}
                    {selectedModel ? `消耗 ${totalCreditCost} 积分` : aspectRatio}
                  </span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Right Main Workspace: Gallery + Async Task List */}
        <main className="flex min-h-0 flex-1 flex-col bg-[#f3f9f8]">
          {/* Right View Switcher Bar */}
          <div className="flex items-center justify-between border-b border-teal-100/90 bg-white/90 px-6 py-2.5 backdrop-blur-sm">
            <div className="inline-flex items-center gap-1 rounded-xl border border-teal-100 bg-[#f3f9f8] p-1">
              <button
                type="button"
                onClick={() => setRightTab("gallery")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  rightTab === "gallery"
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 text-teal-500" />
                作品画廊 ({categoryRecords.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab("tasks")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  rightTab === "tasks"
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <ListChecks className="h-3.5 w-3.5 text-sky-500" />
                任务列表 ({categoryTasks.length})
                {categoryRunningTasksCount > 0 && (
                  <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-teal-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    {categoryRunningTasksCount} 进行中
                  </span>
                )}
              </button>
            </div>

            {categoryRunningTasksCount > 0 && rightTab === "gallery" && (
              <button
                type="button"
                onClick={() => setRightTab("tasks")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700 transition hover:bg-teal-100"
              >
                <Loader2 className="h-3 w-3 animate-spin text-teal-600" />
                当前类目有 {categoryRunningTasksCount} 个任务正在绘制，点击查看 →
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1">
            {rightTab === "gallery" ? (
              <GalleryGrid
                categories={categories}
                activeIndustry={industry}
                records={categoryRecords}
                isGenerating={runningPendingImagesInCurrentIndustry > 0}
                pendingCount={runningPendingImagesInCurrentIndustry}
                isLoggedIn={Boolean(user)}
                onOpenAuth={() => router.push("/login")}
                onPreview={setPreviewRecord}
                onToggleFavorite={handleToggleFavorite}
                onRemix={handleRemix}
                onDelete={handleDeleteRecord}
                onDownloadSingle={handleDownloadSingle}
              />
            ) : (
              <TaskListPanel
                tasks={categoryTasks}
                categories={categories}
                onPreviewAsset={setPreviewRecord}
                onRemixAsset={handleRemix}
              />
            )}
          </div>
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-xs font-medium text-teal-800 shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-teal-500" />
          <span>{toast}</span>
        </div>
      )}

      {/* Modals */}
      <BillingModal
        open={billingModalOpen}
        onClose={() => setBillingModalOpen(false)}
        user={user}
        publicSettings={publicSettings}
      />

      <ImageLightbox
        record={previewRecord}
        onClose={() => setPreviewRecord(null)}
        onToggleFavorite={handleToggleFavorite}
        onRemix={handleRemix}
        onDelete={handleDeleteRecord}
        onDownload={handleDownloadSingle}
      />
    </div>
  );
}
