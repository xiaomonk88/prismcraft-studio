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
  ClientUser,
  GenerateRequestPayload,
  GeneratedImageRecord,
  GenerationTaskRecord,
  IndustryCategory,
  IndustryField,
  IndustryPreset,
  LayoutRegion,
  PublicModelPricing,
  PublicSettings,
  PublicStyle,
  QualityLevel,
  StudioMode,
  SubjectMode,
  UserUpload,
} from "@/types/studio";
import { compileLayoutPrompt, LAYOUT_PRESETS, type LayoutPreset } from "@/lib/layout-presets";
import { ASPECT_RATIOS } from "@/lib/styles";
import { EMPTY_CATEGORY_CONFIG, filterAllowed, pickDefault } from "@/lib/category-config";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { SubjectImagePanel } from "./SubjectImagePanel";
import { AddTextPanel } from "./AddTextPanel";
import { BillingModal } from "./BillingModal";
import { IndustryForm } from "./IndustryForm";
import { ProLayoutCanvas } from "./ProLayoutCanvas";
import { ReferenceStylePanel } from "./ReferenceStylePanel";
import { ParameterPanel } from "./ParameterPanel";
import { GalleryGrid } from "./GalleryGrid";
import { TaskListPanel } from "./TaskListPanel";
import { ImageLightbox } from "./ImageLightbox";

interface CatalogScene {
  id: string;
  industry: string;
  name: string;
  description: string;
  defaultAspectRatio: AspectRatioId;
  defaultStyleId: string;
  styleSummaryZh: string;
  hasStyleDna: boolean;
  subjectMode: SubjectMode;
  /** Public fields: select option values are option labels; the server maps them to prompt text. */
  fields: IndustryField[];
  itemCount: number;
}

interface UserPresetDto {
  id: string;
  categoryId: string;
  sceneId: string;
  name: string;
  fieldValues: Record<string, string>;
  params: { aspectRatio?: string; quality?: string; styleId?: string; negativePrompt?: string };
}

const EMPTY_PRESET: IndustryPreset = {
  id: "",
  industry: "",
  name: "",
  description: "",
  defaultAspectRatio: "3:4",
  defaultStyleId: "none",
  defaultQuality: "hd",
  fields: [],
  promptTemplate: "",
};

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
  return {
    id: s.id,
    industry: s.industry,
    name: s.name,
    description: s.description,
    defaultAspectRatio: s.defaultAspectRatio || "3:4",
    defaultStyleId: s.defaultStyleId || "none",
    defaultQuality: "hd",
    fields: Array.isArray(s.fields) ? s.fields : [],
    promptTemplate: "",
    hasStyleDna: s.hasStyleDna,
    subjectMode: s.subjectMode || "none",
    isMaterialLibrary: Boolean(s.hasStyleDna || s.itemCount > 0),
    materialItemCount: s.itemCount,
    materialSummaryZh: s.styleSummaryZh || undefined,
  };
}

function userPresetToPreset(p: UserPresetDto, scene: CatalogScene): IndustryPreset {
  const base = catalogSceneToPreset(scene);
  return {
    ...base,
    id: p.id,
    name: p.name,
    description: `基于「${scene.name}」保存的我的模板`,
    baseSceneId: scene.id,
    isCustom: true,
    defaultAspectRatio: (p.params.aspectRatio as AspectRatioId) || base.defaultAspectRatio,
    defaultStyleId: p.params.styleId || base.defaultStyleId,
    defaultQuality: (p.params.quality as QualityLevel) || base.defaultQuality,
    fields: base.fields.map((f) => ({ ...f, defaultValue: p.fieldValues[f.key] ?? f.defaultValue })),
  };
}

function summarizeStandard(preset: IndustryPreset, values: Record<string, string>): string {
  const parts = preset.fields
    .map((f) => {
      const v = (values[f.key] ?? f.defaultValue ?? "").trim();
      return v ? `${f.label.replace(/（可选）|\(可选\)/g, "")}：${v}` : null;
    })
    .filter(Boolean);
  return [preset.name, ...parts].join("｜");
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
  const [categoryNames, setCategoryNames] = useState<Record<string, string>>({});
  const [styles, setStyles] = useState<PublicStyle[]>([]);
  // "My uploads" and the one picked as subject image for the next generation
  const [uploads, setUploads] = useState<UserUpload[]>([]);
  const [subjectPref, setSubjectPref] = useState<string>("");
  // Text to render in the image (product scenes)
  const [addText, setAddText] = useState<string>("");
  const [textPlacement, setTextPlacement] = useState<"product" | "scene">("product");
  const [catalogScenes, setCatalogScenes] = useState<CatalogScene[]>([]);
  const [dynamicLayoutPresets, setDynamicLayoutPresets] = useState<LayoutPreset[]>(LAYOUT_PRESETS);
  const [studioMode, setStudioMode] = useState<StudioMode>("standard");
  const [industry, setIndustry] = useState<string>("travel");
  const [userPresets, setUserPresets] = useState<UserPresetDto[]>([]);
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
  const [aspectRatioPref, setAspectRatio] = useState<AspectRatioId>("3:4");
  // User's preferred tier; the effective tier is clamped to what the selected model offers
  const [qualityPref, setQuality] = useState<QualityLevel>("hd");
  const [styleIdPref, setStyleId] = useState<string>("editorial-lifestyle");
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
  const [adminPreview, setAdminPreview] = useState<{ text: string | null; loading: boolean }>({
    text: null,
    loading: false,
  });

  // "My templates" are stored server-side and rendered on top of their base admin scene
  const customPresets = useMemo<IndustryPreset[]>(() => {
    const byId = new Map(catalogScenes.map((sc) => [sc.id, sc]));
    return userPresets
      .map((p) => {
        const scene = byId.get(p.sceneId);
        return scene && scene.industry === p.categoryId ? userPresetToPreset(p, scene) : null;
      })
      .filter((p): p is IndustryPreset => p !== null);
  }, [userPresets, catalogScenes]);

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
        const [meRes, modelsRes, catalogRes, presetsRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/models"),
          fetch("/api/catalog"),
          fetch("/api/presets"),
        ]);
        const presetsData = presetsRes.ok ? await presetsRes.json() : { presets: [] };

        const meData = await meRes.json();
        const modelsData = await modelsRes.json();
        const catalogData = await catalogRes.json();

        if (meData.publicSettings) setPublicSettings(meData.publicSettings);
        if (meData.user) {
          setUser(meData.user);
          loadUserAssets();
          loadUserTasks();
          fetch("/api/uploads")
            .then((r) => (r.ok ? r.json() : { uploads: [] }))
            .then((d) => setUploads(Array.isArray(d.uploads) ? d.uploads : []))
            .catch(() => {});
        }
        if (Array.isArray(modelsData.models)) {
          setModels(modelsData.models);
          if (modelsData.models[0]) {
            setSelectedModelId(modelsData.models[0].id);
          }
        }
        setUserPresets(Array.isArray(presetsData.presets) ? presetsData.presets : []);
        if (catalogData.categoryNames) setCategoryNames(catalogData.categoryNames);
        if (Array.isArray(catalogData.styles)) setStyles(catalogData.styles);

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
      EMPTY_PRESET
    );
  }, [industryPresets, activePresetId]);
  const activeSceneSubjectMode: SubjectMode = activePreset.subjectMode || "none";

  // ---- Category-driven parameters (empty allow-list = everything allowed) ----
  const categoryConfig = useMemo(
    () => categories.find((c) => c.id === industry)?.config || EMPTY_CATEGORY_CONFIG,
    [categories, industry]
  );
  const categoryModels = useMemo(
    () => filterAllowed(models, categoryConfig.allowedModelIds),
    [models, categoryConfig]
  );
  const categoryStyles = useMemo(
    () => filterAllowed(styles, categoryConfig.allowedStyleIds),
    [styles, categoryConfig]
  );
  const categoryRatios = useMemo(
    () => filterAllowed(ASPECT_RATIOS, categoryConfig.allowedRatios),
    [categoryConfig]
  );

  // ---- Subject image (standard mode, scenes that allow it) ----
  const activeSubjectMode: SubjectMode =
    studioMode === "standard" ? activeSceneSubjectMode : "none";
  const subjectUploadId =
    activeSubjectMode !== "none" && uploads.some((u) => u.id === subjectPref) ? subjectPref : "";
  const subjectExtraCredits = publicSettings.subjectExtraCredits || 0;
  const showAddText = activeSubjectMode !== "none";
  const effectiveAddText = showAddText ? addText.trim() : "";
  const effectivePlacement: "product" | "scene" = subjectUploadId ? textPlacement : "scene";
  // With a subject image (or when the scene requires one) only edit-capable models can be used
  const needsEditModel = Boolean(subjectUploadId) || activeSubjectMode === "required";
  const availableModels = useMemo(
    () => (needsEditModel ? categoryModels.filter((m) => m.supportsEdit) : categoryModels),
    [categoryModels, needsEditModel]
  );
  const noEditModelInCategory =
    activeSubjectMode !== "none" && !categoryModels.some((m) => m.supportsEdit);

  const selectedModel = useMemo(() => {
    const ids = availableModels.map((m) => m.id);
    const id = pickDefault([selectedModelId, categoryConfig.defaultModelId], ids);
    return availableModels.find((m) => m.id === id) || null;
  }, [availableModels, selectedModelId, categoryConfig]);

  const aspectRatio = useMemo(
    () =>
      (pickDefault(
        [aspectRatioPref, categoryConfig.defaultRatio],
        categoryRatios.map((r) => r.id)
      ) || aspectRatioPref) as AspectRatioId,
    [aspectRatioPref, categoryConfig, categoryRatios]
  );

  const styleId = useMemo(
    () =>
      pickDefault(
        [styleIdPref, categoryConfig.defaultStyleId, "none"],
        categoryStyles.map((s) => s.id)
      ),
    [styleIdPref, categoryConfig, categoryStyles]
  );

  const quality: QualityLevel = useMemo(() => {
    const tiers = selectedModel?.tiers || [];
    if (tiers.length === 0 || tiers.some((t) => t.id === qualityPref)) return qualityPref;
    return (tiers.find((t) => t.id === "hd") || tiers[0]).id;
  }, [selectedModel, qualityPref]);

  const unitCreditCost = useMemo(
    () =>
      (selectedModel?.tiers.find((t) => t.id === quality)?.price ?? 0) +
      (subjectUploadId ? subjectExtraCredits : 0),
    [selectedModel, quality, subjectUploadId, subjectExtraCredits]
  );

  const totalCreditCost = unitCreditCost * count;


  const handleSwitchIndustry = (nextIndustry: string) => {
    setIndustry(nextIndustry);
    // Apply the new category's defaults; values it doesn't allow are clamped automatically
    const nextCfg = categories.find((c) => c.id === nextIndustry)?.config;
    if (nextCfg?.defaultModelId) setSelectedModelId(nextCfg.defaultModelId);
    if (nextCfg?.defaultQuality) setQuality(nextCfg.defaultQuality);
    if (nextCfg?.defaultStyleId) setStyleId(nextCfg.defaultStyleId);
    if (nextCfg?.defaultRatio) setAspectRatio(nextCfg.defaultRatio);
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
    const res = await fetch("/api/presets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: industry,
        sceneId: activePreset.baseSceneId || activePreset.id,
        name,
        fieldValues,
        params: { aspectRatio, quality, styleId, negativePrompt },
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.preset) {
      setErrorBanner(data.error || "保存模板失败");
      return;
    }
    setUserPresets((prev) => [...prev, data.preset as UserPresetDto]);
    setActivePresetId(data.preset.id);
    showToast(`已保存自定义模板「${name}」`);
  };

  const handleDeleteCustomPreset = async (id: string) => {
    const res = await fetch(`/api/presets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) {
      setErrorBanner("删除模板失败，请稍后重试");
      return;
    }
    setUserPresets((prev) => prev.filter((p) => p.id !== id));
    if (activePresetId === id) {
      const first = catalogScenes.find((sc) => sc.industry === industry);
      if (first) applyPresetDefaults(catalogSceneToPreset(first));
    }
    showToast("已删除自定义模板");
  };

  // Style reference priority (applied server-side):
  // 1. the user's own uploaded reference images  2. the scene's admin-distilled style (standard mode only)
  const sceneHasDna = studioMode === "standard" && Boolean(activePreset.hasStyleDna);
  const styleSourceLabel = learnedStylePrompt.trim()
    ? "优先使用：你的自定义参考图风格"
    : sceneHasDna
      ? `已自动匹配素材库「${activePreset.name}」规范（免额外识图费）`
      : null;

  const promptSummary = useMemo(() => {
    if (studioMode === "pro") {
      return compileLayoutPrompt(proSceneSummary, proRegions, aspectRatio).rawPrompt;
    }
    if (!activePreset.id) return "";
    const base = summarizeStandard(activePreset, fieldValues);
    return effectiveAddText
      ? `${base}｜添加文字：${effectiveAddText}（${effectivePlacement === "product" ? "印在商品上" : "作为画面标题"}）`
      : base;
  }, [studioMode, proSceneSummary, proRegions, aspectRatio, activePreset, fieldValues, effectiveAddText, effectivePlacement]);

  /** The server compiles the final prompt; we only send ids and what the user entered. */
  const buildPayload = (): GenerateRequestPayload => ({
    modelPricingId: selectedModel?.id || "",
    mode: studioMode,
    categoryId: industry,
    sceneId: studioMode === "standard" ? activePreset.baseSceneId || activePreset.id : undefined,
    userPresetId: studioMode === "standard" && activePreset.isCustom ? activePreset.id : undefined,
    fieldValues: studioMode === "standard" ? fieldValues : undefined,
    proSceneSummary: studioMode === "pro" ? proSceneSummary : undefined,
    layoutRegions: studioMode === "pro" ? proRegions : undefined,
    styleId,
    negativePrompt,
    referenceStyleDna: learnedStylePrompt.trim() || undefined,
    subjectUploadId: subjectUploadId || undefined,
    addText: effectiveAddText || undefined,
    textPlacement: effectiveAddText ? effectivePlacement : undefined,
    aspectRatio,
    quality,
    count,
    enhancePrompt,
  });

  const loadAdminPreview = async () => {
    setAdminPreview((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch("/api/prompt/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      setAdminPreview({ text: data.compiledPrompt || data.error || "预览失败", loading: false });
    } catch {
      setAdminPreview({ text: "预览请求失败", loading: false });
    }
  };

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
      if (activeSubjectMode === "required" && !subjectUploadId) {
        setErrorBanner("该场景需要先上传主体图（商品 / 人物照片）");
        return;
      }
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
        body: JSON.stringify(buildPayload()),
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
      const { _addText, _textPlacement, ...plainValues } = record.fieldValues || {};
      setFieldValues(plainValues);
      setAddText(_addText || "");
      if (_textPlacement === "product" || _textPlacement === "scene") setTextPlacement(_textPlacement);
    }
    setAspectRatio(record.aspectRatio);
    setQuality(record.quality);
    setStyleId(record.styleId);
    setNegativePrompt(record.negativePrompt || "");
    if (record.subjectUploadId) {
      setSubjectPref(record.subjectUploadId);
      if (!uploads.some((u) => u.id === record.subjectUploadId)) {
        showToast("已回填参数；原作品使用的主体图已从「我的素材」删除，请重新上传");
        return;
      }
    }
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

              {availableModels.length === 0 ? (
                <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-800">
                  {models.length === 0
                    ? "管理员尚未上架生图模型。"
                    : needsEditModel
                      ? "当前类目暂无支持主体图的生图模型。"
                      : "当前类目暂无可用的生图模型。"}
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
                  {availableModels.map((m) => {
                    const price =
                      (m.tiers.find((t) => t.id === quality)?.price ?? m.tiers[0]?.price ?? 0) +
                      (subjectUploadId ? subjectExtraCredits : 0);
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
                ratios={categoryRatios}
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

            {activeSubjectMode !== "none" && user && (
              <SubjectImagePanel
                mode={activeSubjectMode}
                uploads={uploads}
                selectedId={subjectUploadId}
                extraCredits={subjectExtraCredits}
                noCapableModel={noEditModelInCategory}
                onSelect={setSubjectPref}
                onUploaded={(u) => setUploads((prev) => [u, ...prev])}
                onDeleted={(id) => setUploads((prev) => prev.filter((u) => u.id !== id))}
              />
            )}

            {studioMode === "standard" && showAddText && (
              <AddTextPanel
                text={addText}
                placement={textPlacement}
                hasSubject={Boolean(subjectUploadId)}
                onChangeText={setAddText}
                onChangePlacement={setTextPlacement}
              />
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
              ratios={categoryRatios}
              styles={categoryStyles}
              aspectRatio={aspectRatio}
              quality={quality}
              styleId={styleId}
              count={count}
              negativePrompt={negativePrompt}
              enhancePrompt={enhancePrompt}
              tiers={selectedModel?.tiers || []}
              actualRatios={selectedModel?.actualRatios || {}}
              promptSummary={promptSummary}
              adminPreview={
                user?.role === "ADMIN" ? { ...adminPreview, onLoad: loadAdminPreview } : undefined
              }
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
                categoryNames={categoryNames}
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
                categoryNames={categoryNames}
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
      {user?.mustChangePassword && (
        <ChangePasswordModal
          forced
          onSuccess={() => {
            setUser((prev) => (prev ? { ...prev, mustChangePassword: false } : prev));
            window.location.reload();
          }}
        />
      )}

      <BillingModal
        open={billingModalOpen}
        onClose={() => setBillingModalOpen(false)}
        user={user}
        publicSettings={publicSettings}
      />

      <ImageLightbox
        record={previewRecord}
        categoryNames={categoryNames}
        styleNames={Object.fromEntries(styles.map((st) => [st.id, st.name]))}
        onClose={() => setPreviewRecord(null)}
        onToggleFavorite={handleToggleFavorite}
        onRemix={handleRemix}
        onDelete={handleDeleteRecord}
        onDownload={handleDownloadSingle}
      />
    </div>
  );
}
