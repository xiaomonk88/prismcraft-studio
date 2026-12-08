"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Cpu,
  ExternalLink,
  FolderHeart,
  Grid3X3,
  Image as ImageIcon,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListChecks,
  Palette,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";

import { AdminCategories } from "@/components/AdminCategories";
import { AdminMaterialLibrary } from "@/components/AdminMaterialLibrary";
import { AdminLayoutPresets } from "@/components/AdminLayoutPresets";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { AdminModelEditModal } from "@/components/AdminModelEditModal";
import { AdminStyles } from "@/components/AdminStyles";
import { AdminTasks } from "@/components/AdminTasks";
import {
  BatchIndustryBar,
  BatchIndustryModal,
  IndustryFilterBar,
  IndustryScopeBadges,
  matchesAdminIndustryFilter,
  type SimpleCategory,
} from "@/components/IndustryScopeSelector";
import type { ModelParamConfig } from "@/lib/model-config";

type AdminTab =
  | "overview"
  | "tasks"
  | "categories"
  | "materials"
  | "styles"
  | "layouts"
  | "channels"
  | "models"
  | "users"
  | "settings";

interface OverviewStats {
  totalUsers: number;
  totalBalance: number;
  totalRecharged: number;
  totalConsumed: number;
  activeChannels: number;
  activeModels: number;
  totalImages: number;
}

interface ChannelRow {
  id: string;
  name: string;
  baseUrl: string;
  maskedApiKey: string;
  chatModel: string;
  enabled: boolean;
  priority: number;
}

interface ModelRow {
  id: string;
  channelId: string;
  channelName: string;
  displayName: string;
  modelId: string;
  priceStandard: number;
  priceHd: number;
  priceUltra: number;
  enabled: boolean;
  sortOrder: number;
  paramConfig: ModelParamConfig;
  industryIds: string[];
}

interface UserRow {
  id: string;
  username: string;
  email: string;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "BANNED";
  credits: number;
  totalRecharged: number;
  totalConsumed: number;
  createdAt: number;
}

const TAB_META: Record<AdminTab, { title: string; subtitle: string }> = {
  overview: {
    title: "运营数据概览",
    subtitle: "用户、积分、消耗与渠道概况",
  },
  tasks: {
    title: "生图任务管理",
    subtitle: "全部任务、失败原因与扣退款明细",
  },
  categories: {
    title: "行业大类管理",
    subtitle: "管理顶层行业分类与默认画幅/参数；各类资源在各自页面设置适用行业",
  },
  styles: {
    title: "视觉风格库",
    subtitle: "设置风格英文提示词与适用行业（通用 / 单选 / 多选）",
  },
  channels: {
    title: "API 渠道池管理",
    subtitle: "统一托管多个 OpenAI 兼容中转站 Token，AES-256 加密存储，前端完全不可见",
  },
  models: {
    title: "生图模型与积分定价",
    subtitle: "绑定渠道、设置各档单价与适用行业（通用 / 单选 / 多选）",
  },
  materials: {
    title: "场景库管理",
    subtitle: "管理细分场景表单、参考样图与适用行业（通用 / 单选 / 多选）",
  },
  layouts: {
    title: "构图预设模板管理",
    subtitle: "专业模式构图预设与适用行业（通用 / 单选 / 多选）",
  },
  users: {
    title: "用户与余额管理",
    subtitle: "账号管理与积分调整",
  },
  settings: {
    title: "系统与注册设置",
    subtitle: "注册、兑换比例、赠送与公告",
  },
};

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [editingModel, setEditingModel] = useState<ModelRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Data States
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [models, setModels] = useState<ModelRow[]>([]);
  const [categories, setCategories] = useState<SimpleCategory[]>([]);
  const [categoryCount, setCategoryCount] = useState<number>(0);
  const [materialCount, setMaterialCount] = useState<number>(0);
  const [layoutCount, setLayoutCount] = useState<number>(0);
  const [modelIndustryFilter, setModelIndustryFilter] = useState<string>("all");
  const [checkedModelIds, setCheckedModelIds] = useState<string[]>([]);
  const [batchModelModalOpen, setBatchModelModalOpen] = useState(false);
  const [tabFilterSeed, setTabFilterSeed] = useState<{ tab: AdminTab; industryId: string; seq: number }>({
    tab: "overview",
    industryId: "all",
    seq: 0,
  });
  const [users, setUsers] = useState<UserRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [settings, setSettings] = useState({
    allowRegister: true,
    creditsPerYuan: 10,
    registerBonusCredits: 20,
    siteName: "PrismCraft Studio",
    rechargeNotice: "",
    researchChannelId: "",
    researchModelId: "",
    taskTimeoutSeconds: 300,
    subjectExtraCredits: 0,
  });
  const [researchModelsPool, setResearchModelsPool] = useState<string[]>([]);
  const [fetchingResearchModels, setFetchingResearchModels] = useState(false);

  // Modals
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [createUserModalOpen, setCreateUserModalOpen] = useState(false);
  const [creditModalUser, setCreditModalUser] = useState<UserRow | null>(null);

  // Form States
  const [newChannel, setNewChannel] = useState({
    name: "",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    chatModel: "gpt-4o-mini",
    priority: 10,
  });
  const [testingChannel, setTestingChannel] = useState(false);
  const [channelTestMsg, setChannelTestMsg] = useState<string | null>(null);
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
  const [discoveredChatModels, setDiscoveredChatModels] = useState<string[]>([]);

  // Batch staged models to add inside the Add Model modal
  interface StagedModelItem {
    key: string;
    modelId: string;
    displayName: string;
    priceStandard: number;
    priceHd: number;
    priceUltra: number;
  }
  const [selectedModelChannelId, setSelectedModelChannelId] = useState<string>("");
  const [stagedModels, setStagedModels] = useState<StagedModelItem[]>([]);

  // Fetched upstream models for the selected channel inside the Add Model modal
  const [fetchingChannelModels, setFetchingChannelModels] = useState(false);
  const [channelImageModels, setChannelImageModels] = useState<string[]>([]);
  const [channelAllModels, setChannelAllModels] = useState<string[]>([]);
  const [showAllFetchedModels, setShowAllFetchedModels] = useState(false);
  const [modelPickerSearch, setModelPickerSearch] = useState("");
  const [fetchModelsError, setFetchModelsError] = useState<string | null>(null);

  const [creditDelta, setCreditDelta] = useState<number>(100);
  const [creditRemark, setCreditRemark] = useState<string>("线下转账人工充值");

  const [newUserForm, setNewUserForm] = useState({
    username: "",
    email: "",
    password: "",
    initialCredits: 100,
    role: "USER" as "USER" | "ADMIN",
  });

  const notify = (msg: string) => {
    setToast(msg);
    setErrorMsg(null);
    setTimeout(() => setToast(null), 2800);
  };

  const loadAll = useCallback(async () => {
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      if (!meData.user || meData.user.role !== "ADMIN") {
        setAuthorized(false);
        return;
      }
      setAuthorized(true);
      if (meData.user.mustChangePassword) {
        // All admin APIs are blocked until the initial password is changed
        setMustChangePassword(true);
        return;
      }

      const [ovRes, chRes, mdRes, usRes, stRes, catRes] = await Promise.all([
        fetch("/api/admin/overview"),
        fetch("/api/admin/channels"),
        fetch("/api/admin/models"),
        fetch(`/api/admin/users?q=${encodeURIComponent(userSearch)}`),
        fetch("/api/admin/settings"),
        fetch("/api/admin/categories"),
      ]);

      const [ov, ch, md, us, st, cat] = await Promise.all([
        ovRes.json(),
        chRes.json(),
        mdRes.json(),
        usRes.json(),
        stRes.json(),
        catRes.json(),
      ]);

      if (ov.stats) setStats(ov.stats);
      if (ch.channels) {
        setChannels(ch.channels);
        if (ch.channels[0]) {
          setSelectedModelChannelId((prev) => prev || ch.channels[0].id);
        }
      }
      if (md.models) setModels(md.models);
      if (us.users) setUsers(us.users);
      if (st.settings) setSettings(st.settings);
      if (Array.isArray(cat.categories)) {
        setCategories(cat.categories);
        setCategoryCount(cat.categories.length);
      }
    } catch {
      setErrorMsg("加载后台数据失败");
    }
  }, [userSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const fetchModelsForChannel = useCallback(async (channelId: string) => {
    if (!channelId) {
      setChannelImageModels([]);
      setChannelAllModels([]);
      return;
    }
    setFetchingChannelModels(true);
    setFetchModelsError(null);
    setModelPickerSearch("");
    try {
      const res = await fetch("/api/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId }),
      });
      const data = await res.json();
      if (!data.ok) {
        setFetchModelsError(data.error || "拉取模型列表失败");
        setChannelImageModels([]);
        setChannelAllModels([]);
        return;
      }
      const imgList: string[] = Array.isArray(data.imageModels) ? data.imageModels : [];
      const allList: string[] = Array.isArray(data.allModels) ? data.allModels : [];
      setChannelImageModels(imgList);
      setChannelAllModels(allList);
      setShowAllFetchedModels(imgList.length === 0);
    } catch {
      setFetchModelsError("拉取失败，请检查渠道地址");
    } finally {
      setFetchingChannelModels(false);
    }
  }, []);

  useEffect(() => {
    if (modelModalOpen && selectedModelChannelId) {
      fetchModelsForChannel(selectedModelChannelId);
    }
  }, [modelModalOpen, selectedModelChannelId, fetchModelsForChannel]);

  const handleToggleStagedModel = (modelId: string) => {
    setStagedModels((prev) => {
      const exists = prev.some((item) => item.modelId === modelId);
      if (exists) {
        return prev.filter((item) => item.modelId !== modelId);
      }
      return [
        ...prev,
        {
          key: `stg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          modelId,
          displayName: modelId,
          priceStandard: 10,
          priceHd: 20,
          priceUltra: 30,
        },
      ];
    });
  };

  const handleStageAllImageModels = () => {
    setStagedModels((prev) => {
      const existingIds = new Set(prev.map((i) => i.modelId));
      const toAdd = channelImageModels
        .filter((id) => !existingIds.has(id))
        .map((id, idx) => ({
          key: `stg-${Date.now()}-${idx}`,
          modelId: id,
          displayName: id,
          priceStandard: 10,
          priceHd: 20,
          priceUltra: 30,
        }));
      return [...prev, ...toAdd];
    });
  };

  const handleAddEmptyStagedRow = () => {
    setStagedModels((prev) => [
      ...prev,
      {
        key: `stg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        modelId: "",
        displayName: "",
        priceStandard: 10,
        priceHd: 20,
        priceUltra: 30,
      },
    ]);
  };

  const handleTestNewChannel = async () => {
    setTestingChannel(true);
    setChannelTestMsg(null);
    setDiscoveredModels([]);
    setDiscoveredChatModels([]);
    try {
      const res = await fetch("/api/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelId: editingChannelId || undefined,
          baseUrl: newChannel.baseUrl,
          apiKey: newChannel.apiKey,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setChannelTestMsg(
          `连接成功 (${data.latencyMs}ms)，检测到 ${data.totalModels} 个可用模型`
        );
        const allList: string[] = Array.isArray(data.allModels) ? data.allModels : [];
        const imgList: string[] = Array.isArray(data.imageModels) ? data.imageModels : [];
        const imgSet = new Set(imgList);
        const chatList = allList.filter((m) => !imgSet.has(m));
        setDiscoveredModels(imgList);
        setDiscoveredChatModels(chatList);
      } else {
        setChannelTestMsg(`连接失败：${data.error}`);
      }
    } finally {
      setTestingChannel(false);
    }
  };

  const handleOpenEditChannel = (ch: ChannelRow) => {
    setEditingChannelId(ch.id);
    setNewChannel({
      name: ch.name,
      baseUrl: ch.baseUrl,
      apiKey: "",
      chatModel: ch.chatModel,
      priority: ch.priority,
    });
    setChannelTestMsg(null);
    setDiscoveredModels([]);
    setDiscoveredChatModels([]);
    setChannelModalOpen(true);
  };

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(editingChannelId);
    const res = await fetch("/api/admin/channels", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        isEdit ? { id: editingChannelId, ...newChannel } : newChannel
      ),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || (isEdit ? "更新渠道失败" : "添加渠道失败"));
      return;
    }
    setEditingChannelId(null);
    setNewChannel({
      name: "",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "",
      chatModel: "gpt-4o-mini",
      priority: 10,
    });
    setChannelTestMsg(null);
    setDiscoveredModels([]);
    setDiscoveredChatModels([]);
    setChannelModalOpen(false);
    notify(isEdit ? "渠道配置已更新" : "已加密保存新的 API 渠道");
    loadAll();
  };

  const handleToggleChannel = async (ch: ChannelRow) => {
    await fetch("/api/admin/channels", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ch.id, enabled: !ch.enabled }),
    });
    notify(ch.enabled ? "已禁用渠道" : "已启用渠道");
    loadAll();
  };

  const handleDeleteChannel = async (id: string) => {
    await fetch(`/api/admin/channels?id=${id}`, { method: "DELETE" });
    notify("已删除渠道及其关联模型");
    loadAll();
  };

  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModelChannelId) {
      setErrorMsg("请先选择所属 API 渠道");
      return;
    }
    const validItems = stagedModels
      .filter((m) => m.modelId.trim())
      .map((m) => ({
        channelId: selectedModelChannelId,
        modelId: m.modelId.trim(),
        displayName: m.displayName.trim() || m.modelId.trim(),
        priceStandard: m.priceStandard,
        priceHd: m.priceHd,
        priceUltra: m.priceUltra,
      }));

    if (validItems.length === 0) {
      setErrorMsg("请至少添加一个模型");
      return;
    }

    const res = await fetch("/api/admin/models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: validItems }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "批量上架模型定价失败");
      return;
    }
    setStagedModels([]);
    setModelModalOpen(false);
    notify(`已成功批量上架 ${data.count || validItems.length} 个生图模型`);
    loadAll();
  };

  const handleToggleModel = async (m: ModelRow) => {
    await fetch("/api/admin/models", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: m.id, enabled: !m.enabled }),
    });
    notify(m.enabled ? "模型已下架" : "模型已上架");
    loadAll();
  };

  const handleDeleteModel = async (id: string) => {
    await fetch(`/api/admin/models?id=${id}`, { method: "DELETE" });
    notify("已删除模型定价");
    loadAll();
  };

  const handleAdjustCredits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditModalUser) return;
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: creditModalUser.id,
        creditDelta,
        remark: creditRemark,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "调整余额失败");
      return;
    }
    setCreditModalUser(null);
    notify(
      `已为「${creditModalUser.username}」调整 ${creditDelta > 0 ? `+${creditDelta}` : creditDelta} 积分`
    );
    loadAll();
  };

  const handleToggleUserBan = async (u: UserRow) => {
    const nextStatus = u.status === "ACTIVE" ? "BANNED" : "ACTIVE";
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "操作失败");
      return;
    }
    notify(nextStatus === "BANNED" ? "已禁用该用户" : "已恢复该用户");
    loadAll();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newUserForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "创建用户失败");
      return;
    }
    setNewUserForm({
      username: "",
      email: "",
      password: "",
      initialCredits: 100,
      role: "USER",
    });
    setCreateUserModalOpen(false);
    notify("已成功创建新用户账号");
    loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "保存设置失败");
      return;
    }
    setSettings(data.settings);
    notify("系统设置已更新并立即生效");
  };

  if (authorized === null) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f3f9f8]">
        <Loader2 className="h-7 w-7 animate-spin text-teal-500" />
      </div>
    );
  }

  if (authorized && mustChangePassword) {
    return (
      <div className="min-h-screen bg-[#f3f9f8]">
        <ChangePasswordModal
          forced
          onSuccess={() => {
            setMustChangePassword(false);
            loadAll();
          }}
        />
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#f3f9f8] p-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
          <Shield className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-xl font-bold text-slate-900">需要管理员权限</h1>
        <p className="mt-2 text-sm text-slate-500">
          请先使用管理员账号登录
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-500/20"
        >
          前往登录页面
        </Link>
      </div>
    );
  }

  const navGroups: Array<{
    group: string;
    items: Array<{
      id: AdminTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }>;
  }> = [
    {
      group: "内容配置",
      items: [
        { id: "categories", label: "行业大类", icon: Layers, badge: categoryCount || undefined },
        { id: "materials", label: "场景库", icon: FolderHeart, badge: materialCount || undefined },
        { id: "styles", label: "视觉风格", icon: Palette },
        { id: "layouts", label: "构图预设", icon: Grid3X3, badge: layoutCount || undefined },
      ],
    },
    {
      group: "模型与渠道",
      items: [
        { id: "channels", label: "API 渠道池", icon: Server, badge: channels.length },
        { id: "models", label: "生图模型定价", icon: Cpu, badge: models.length },
      ],
    },
    {
      group: "运营与系统",
      items: [
        { id: "overview", label: "运营概览", icon: LayoutDashboard },
        { id: "tasks", label: "生图任务", icon: ListChecks },
        { id: "users", label: "用户与余额", icon: Users, badge: users.length },
        { id: "settings", label: "系统设置", icon: Settings },
      ],
    },
  ];
  const navItems = navGroups.flatMap((g) => g.items);

  const handleNavigateFiltered = (
    target: "materials" | "styles" | "layouts" | "models",
    categoryId: string
  ) => {
    if (target === "models") {
      setModelIndustryFilter(categoryId);
    } else {
      setTabFilterSeed((prev) => ({ tab: target, industryId: categoryId, seq: prev.seq + 1 }));
    }
    setTab(target);
  };

  const filteredModels = models.filter((m) =>
    matchesAdminIndustryFilter(m.industryIds || [], modelIndustryFilter)
  );
  const visibleModelIds = filteredModels.map((m) => m.id);
  const allVisibleModelsChecked =
    visibleModelIds.length > 0 && visibleModelIds.every((id) => checkedModelIds.includes(id));
  const toggleModelCheck = (id: string) =>
    setCheckedModelIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  const toggleAllVisibleModels = () =>
    setCheckedModelIds((prev) =>
      allVisibleModelsChecked
        ? prev.filter((id) => !visibleModelIds.includes(id))
        : [...new Set([...prev, ...visibleModelIds])]
    );

  return (
    <div className="flex min-h-screen w-full bg-[#f3f9f8] text-slate-800">
      {batchModelModalOpen && (
        <BatchIndustryModal
          resource="models"
          resourceLabel="模型"
          ids={checkedModelIds}
          categories={categories}
          onClose={() => setBatchModelModalOpen(false)}
          onSaved={async (updated) => {
            setBatchModelModalOpen(false);
            setCheckedModelIds([]);
            notify(`已批量更新 ${updated} 个模型的适用行业`);
            await loadAll();
          }}
        />
      )}
      {editingModel && (
        <AdminModelEditModal
          model={editingModel}
          categories={categories}
          onClose={() => setEditingModel(null)}
          onSaved={() => {
            setEditingModel(null);
            notify("模型定价与参数已更新");
            loadAll();
          }}
        />
      )}
      {/* Grand Fixed Left Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-68 shrink-0 flex-col justify-between overflow-y-auto border-r border-teal-100 bg-white lg:flex">
        <div>
          {/* Brand Header */}
          <div className="flex h-20 items-center gap-3 border-b border-teal-50 px-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-sky-500 shadow-md shadow-teal-500/20">
              <Layers className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-slate-900">
                {settings.siteName}
              </div>
              <div className="text-xs font-medium text-teal-600">Admin Console</div>
            </div>
          </div>

          {/* Grouped Navigation */}
          <nav className="space-y-4 p-4">
            {navGroups.map(({ group, items }) => (
              <div key={group}>
                <div className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-slate-400">
                  {group}
                </div>
                <div className="space-y-1">
                  {items.map(({ id, label, icon: Icon, badge }) => {
                    const active = tab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTab(id)}
                        className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                          active
                            ? "bg-gradient-to-r from-teal-500 to-sky-500 text-white shadow-md shadow-teal-500/20"
                            : "text-slate-600 hover:bg-teal-50/80 hover:text-teal-800"
                        }`}
                      >
                        <span className="inline-flex items-center gap-3">
                          <Icon className="h-4 w-4" />
                          {label}
                        </span>
                        {badge !== undefined && (
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-xs ${
                              active ? "bg-white/20 text-white" : "bg-teal-50 text-teal-700"
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Quick Links */}
        <div className="space-y-2 border-t border-teal-50 p-4">
          <Link
            href="/studio"
            className="flex w-full items-center justify-between rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-sm font-semibold text-teal-800 transition hover:bg-teal-100/70"
          >
            <span>进入生图工作台</span>
            <ExternalLink className="h-4 w-4 text-teal-600" />
          </Link>
          <Link
            href="/"
            className="flex w-full items-center justify-between rounded-xl px-4 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
          >
            <span>查看官网首页</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-teal-100/90 bg-white/85 px-6 backdrop-blur-md lg:px-10">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{TAB_META[tab].title}</h1>
            <p className="mt-0.5 hidden text-sm text-slate-500 sm:block">
              {TAB_META[tab].subtitle}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {tab === "channels" && (
              <button
                type="button"
                onClick={() => {
                  setEditingChannelId(null);
                  setNewChannel({
                    name: "",
                    baseUrl: "https://api.openai.com/v1",
                    apiKey: "",
                    chatModel: "gpt-4o-mini",
                    priority: 10,
                  });
                  setChannelTestMsg(null);
                  setDiscoveredModels([]);
                  setDiscoveredChatModels([]);
                  setChannelModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-500/20 hover:from-teal-600 hover:to-sky-600"
              >
                <Plus className="h-4 w-4" />
                新增 API 渠道
              </button>
            )}
            {tab === "models" && (
              <button
                type="button"
                onClick={() => setModelModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-500/20 hover:from-teal-600 hover:to-sky-600"
              >
                <Plus className="h-4 w-4" />
                上架生图模型
              </button>
            )}
            {tab === "users" && (
              <button
                type="button"
                onClick={() => setCreateUserModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-500/20 hover:from-teal-600 hover:to-sky-600"
              >
                <UserPlus className="h-4 w-4" />
                新建用户
              </button>
            )}
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:border-teal-300 hover:text-teal-700"
            >
              <RefreshCw className="h-4 w-4" />
              <span className="hidden sm:inline">刷新</span>
            </button>
          </div>
        </header>

        {/* Mobile Tab Strip */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-teal-100 bg-white px-4 py-2.5 lg:hidden">
          {navItems.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold ${
                tab === id ? "bg-teal-500 text-white" : "bg-teal-50/70 text-slate-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Page Body */}
        <main className="flex-1 space-y-8 p-6 lg:p-10">
          {errorMsg && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ==================== 1. OVERVIEW ==================== */}
          {tab === "overview" && stats && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: "平台注册用户",
                    value: stats.totalUsers,
                    unit: "人",
                    icon: Users,
                    bg: "bg-teal-50 text-teal-600",
                  },
                  {
                    label: "累计生成作品",
                    value: stats.totalImages,
                    unit: "张",
                    icon: ImageIcon,
                    bg: "bg-sky-50 text-sky-600",
                  },
                  {
                    label: "累计入账积分",
                    value: stats.totalRecharged,
                    unit: "积分",
                    icon: Wallet,
                    bg: "bg-emerald-50 text-emerald-600",
                  },
                  {
                    label: "累计消费积分",
                    value: stats.totalConsumed,
                    unit: "积分",
                    icon: TrendingUp,
                    bg: "bg-cyan-50 text-cyan-600",
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="rounded-3xl border border-teal-100 bg-white p-7 shadow-xs transition hover:shadow-md"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-500">{card.label}</span>
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-2xl ${card.bg}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                      </div>
                      <div className="mt-4 flex items-baseline gap-1.5 font-mono text-3xl font-bold text-slate-900">
                        {card.value.toLocaleString()}
                        <span className="text-sm font-normal text-slate-400">{card.unit}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <div className="rounded-3xl border border-teal-100 bg-white p-8 shadow-xs">
                  <h2 className="text-base font-bold text-slate-900">平台运行状态</h2>
                  <div className="mt-5 grid grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-[#f6fbfa] p-5">
                      <div className="text-xs text-slate-500">已启用上游渠道</div>
                      <div className="mt-1.5 font-mono text-2xl font-bold text-teal-700">
                        {stats.activeChannels} 个
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#f6fbfa] p-5">
                      <div className="text-xs text-slate-500">已上架生图模型</div>
                      <div className="mt-1.5 font-mono text-2xl font-bold text-sky-700">
                        {stats.activeModels} 个
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#f6fbfa] p-5">
                      <div className="text-xs text-slate-500">当前充值汇率</div>
                      <div className="mt-1.5 font-mono text-xl font-bold text-slate-800">
                        ¥1 = {settings.creditsPerYuan} 积分
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#f6fbfa] p-5">
                      <div className="text-xs text-slate-500">自主注册状态</div>
                      <div className="mt-1.5 text-xl font-bold text-emerald-600">
                        {settings.allowRegister ? "已开放注册" : "已关闭注册"}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-teal-100 bg-white p-8 shadow-xs">
                  <h2 className="text-base font-bold text-slate-900">快速上线三步指引</h2>
                  <div className="mt-5 space-y-4 text-sm text-slate-600">
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 font-mono text-xs font-bold text-teal-700">
                        1
                      </span>
                      <div>
                        前往{" "}
                        <button
                          type="button"
                          onClick={() => setTab("channels")}
                          className="font-semibold text-teal-700 underline"
                        >
                          API 渠道池
                        </button>{" "}
                        添加 OpenAI 兼容中转站并测试连通性。
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-100 font-mono text-xs font-bold text-sky-700">
                        2
                      </span>
                      <div>
                        前往{" "}
                        <button
                          type="button"
                          onClick={() => setTab("models")}
                          className="font-semibold text-sky-700 underline"
                        >
                          生图模型定价
                        </button>{" "}
                        上架模型（如 <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">gpt-image-1</code>）并设置三档画质积分。
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-mono text-xs font-bold text-emerald-700">
                        3
                      </span>
                      <div>
                        前往{" "}
                        <button
                          type="button"
                          onClick={() => setTab("users")}
                          className="font-semibold text-emerald-700 underline"
                        >
                          用户与余额管理
                        </button>{" "}
                        中加款。
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. CHANNELS ==================== */}
          {tab === "channels" && (
            <div className="overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-xs">
              {channels.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Server className="h-12 w-12 text-teal-300" />
                  <h3 className="mt-4 text-base font-semibold text-slate-800">暂无 API 渠道</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    点击右上角「新增 API 渠道」接入你的第一个 OpenAI 兼容中转站
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-teal-100 bg-[#f7fbfa] text-xs font-semibold text-slate-500">
                      <tr>
                        <th className="px-6 py-4">渠道名称</th>
                        <th className="px-6 py-4">Base URL</th>
                        <th className="px-6 py-4">API Key（加密托管）</th>
                        <th className="px-6 py-4">辅助识图/润色模型</th>
                        <th className="px-6 py-4">状态</th>
                        <th className="px-6 py-4 text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {channels.map((ch) => (
                        <tr key={ch.id} className="transition hover:bg-[#f9fdfc]">
                          <td className="px-6 py-4 font-semibold text-slate-900">{ch.name}</td>
                          <td className="px-6 py-4 font-mono text-xs text-slate-600">
                            {ch.baseUrl}
                          </td>
                          <td className="px-6 py-4 font-mono text-xs text-slate-500">
                            {ch.maskedApiKey}
                          </td>
                          <td className="px-6 py-4 font-mono text-xs text-teal-700">
                            {ch.chatModel}
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                                ch.enabled
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {ch.enabled ? "运行中" : "已禁用"}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenEditChannel(ch)}
                                className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                              >
                                编辑
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleChannel(ch)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-300 hover:text-teal-700"
                              >
                                {ch.enabled ? "禁用" : "启用"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteChannel(ch.id)}
                                className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ==================== 3. MODEL PRICING ==================== */}
          {tab === "models" && (
            <div className="overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-xs">
              <div className="border-b border-teal-50 px-6 py-4">
                <IndustryFilterBar
                  categories={categories}
                  value={modelIndustryFilter}
                  onChange={setModelIndustryFilter}
                />
              </div>
              <BatchIndustryBar
                selectedCount={checkedModelIds.length}
                totalVisibleCount={visibleModelIds.length}
                allVisibleSelected={allVisibleModelsChecked}
                onToggleAll={toggleAllVisibleModels}
                onClear={() => setCheckedModelIds([])}
                onOpenBatch={() => setBatchModelModalOpen(true)}
              />
              {models.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Cpu className="h-12 w-12 text-sky-300" />
                  <h3 className="mt-4 text-base font-semibold text-slate-800">暂无已上架模型</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    点击右上角「上架生图模型」添加
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-teal-100 bg-[#f7fbfa] text-xs font-semibold text-slate-500">
                      <tr>
                        <th className="w-10 px-4 py-4"></th>
                        <th className="px-4 py-4">前端展示名称</th>
                        <th className="px-6 py-4">上游模型 ID</th>
                        <th className="px-6 py-4">适用行业</th>
                        <th className="px-6 py-4">绑定渠道</th>
                        <th className="px-6 py-4">标准画质</th>
                        <th className="px-6 py-4">高清 HD</th>
                        <th className="px-6 py-4">超清精细</th>
                        <th className="px-6 py-4">状态</th>
                        <th className="px-6 py-4 text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredModels.map((m) => (
                        <tr key={m.id} className="transition hover:bg-[#f9fdfc]">
                          <td className="px-4 py-4">
                            <input
                              type="checkbox"
                              checked={checkedModelIds.includes(m.id)}
                              onChange={() => toggleModelCheck(m.id)}
                              className="h-4 w-4 rounded accent-teal-500"
                            />
                          </td>
                          <td className="px-4 py-4 font-semibold text-slate-900">
                            {m.displayName}
                          </td>
                          <td className="px-6 py-4">
                            <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-mono text-xs font-medium text-sky-700">
                              {m.modelId}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <IndustryScopeBadges
                              industryIds={m.industryIds || []}
                              categories={categories}
                            />
                          </td>
                          <td className="px-6 py-4 text-slate-600">{m.channelName}</td>
                          <td className="px-6 py-4 font-mono font-semibold text-teal-700">
                            {m.paramConfig.tiers.standard.enabled ? (
                              `${m.priceStandard} 积分`
                            ) : (
                              <span className="font-sans text-xs font-normal text-slate-400">未开启</span>
                            )}
                          </td>
                          <td className="px-6 py-4 font-mono font-semibold text-teal-700">
                            {m.paramConfig.tiers.hd.enabled ? (
                              `${m.priceHd} 积分`
                            ) : (
                              <span className="font-sans text-xs font-normal text-slate-400">未开启</span>
                            )}
                          </td>
                          <td className="px-6 py-4 font-mono font-semibold text-teal-700">
                            {m.paramConfig.tiers.ultra.enabled ? (
                              `${m.priceUltra} 积分`
                            ) : (
                              <span className="font-sans text-xs font-normal text-slate-400">未开启</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                                m.enabled
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {m.enabled ? "已上架" : "已下架"}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingModel(m)}
                                className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                              >
                                编辑
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleModel(m)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-300"
                              >
                                {m.enabled ? "下架" : "上架"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteModel(m.id)}
                                className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ==================== 3.4. CATEGORIES ==================== */}
          {tab === "categories" && (
            <AdminCategories
              onNotify={notify}
              onCountChange={setCategoryCount}
              onNavigateFiltered={handleNavigateFiltered}
            />
          )}

          {/* ==================== 3.5. MATERIAL LIBRARY ==================== */}
          {tab === "materials" && (
            <AdminMaterialLibrary
              key={`mat-${tabFilterSeed.tab === "materials" ? tabFilterSeed.seq : 0}`}
              initialIndustryFilter={
                tabFilterSeed.tab === "materials" ? tabFilterSeed.industryId : "all"
              }
              onNotify={notify}
              onCountChange={setMaterialCount}
            />
          )}

          {tab === "styles" && (
            <AdminStyles
              key={`sty-${tabFilterSeed.tab === "styles" ? tabFilterSeed.seq : 0}`}
              initialIndustryFilter={
                tabFilterSeed.tab === "styles" ? tabFilterSeed.industryId : "all"
              }
              onNotify={notify}
            />
          )}

          {tab === "tasks" && <AdminTasks />}

          {/* ==================== 3.6. LAYOUT PRESETS ==================== */}
          {tab === "layouts" && (
            <AdminLayoutPresets
              key={`lay-${tabFilterSeed.tab === "layouts" ? tabFilterSeed.seq : 0}`}
              initialIndustryFilter={
                tabFilterSeed.tab === "layouts" ? tabFilterSeed.industryId : "all"
              }
              onNotify={notify}
              onCountChange={setLayoutCount}
            />
          )}

          {/* ==================== 4. USERS ==================== */}
          {tab === "users" && (
            <div className="overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-teal-100 px-6 py-5">
                <div className="text-base font-bold text-slate-800">
                  全部注册用户（{users.length}）
                </div>
                <div className="relative w-full sm:w-80">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="按用户昵称或邮箱搜索..."
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] py-2.5 pr-4 pl-10 text-sm outline-none focus:border-teal-400 focus:bg-white"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-teal-100 bg-[#f7fbfa] text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-6 py-4">用户信息</th>
                      <th className="px-6 py-4">角色 / 状态</th>
                      <th className="px-6 py-4">当前积分余额</th>
                      <th className="px-6 py-4">累计入账 / 消耗</th>
                      <th className="px-6 py-4">注册时间</th>
                      <th className="px-6 py-4 text-right">管理操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id} className="transition hover:bg-[#f9fdfc]">
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-900">{u.username}</div>
                          <div className="mt-0.5 font-mono text-xs text-slate-400">{u.email}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                u.role === "ADMIN"
                                  ? "bg-sky-100 text-sky-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {u.role}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                u.status === "ACTIVE"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-600"
                              }`}
                            >
                              {u.status === "ACTIVE" ? "正常" : "已禁用"}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-mono text-base font-bold text-teal-700">
                          {u.credits.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-slate-500">
                          <span className="text-emerald-600">+{u.totalRecharged}</span>
                          <span className="mx-1.5 text-slate-300">/</span>
                          <span>-{u.totalConsumed}</span>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-500">
                          {new Date(u.createdAt).toLocaleDateString("zh-CN")}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCreditModalUser(u);
                                setCreditDelta(100);
                                setCreditRemark("管理员人工充值加款");
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100"
                            >
                              <Coins className="h-3.5 w-3.5" />
                              加款 / 调账
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleUserBan(u)}
                              className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:text-rose-600"
                            >
                              {u.status === "ACTIVE" ? "禁用" : "解封"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 5. SETTINGS ==================== */}
          {tab === "settings" && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-4xl space-y-6 rounded-3xl border border-teal-100 bg-white p-8 shadow-xs"
            >
              <div className="flex items-center justify-between rounded-2xl border border-teal-100 bg-[#f7fbfa] p-5">
                <div>
                  <div className="text-base font-bold text-slate-900">开放新用户自主注册</div>
                  <div className="mt-1 text-sm text-slate-500">
                    关闭后仅管理员可开户
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({ ...settings, allowRegister: !settings.allowRegister })
                  }
                  className={`relative h-7 w-13 shrink-0 rounded-full transition ${
                    settings.allowRegister ? "bg-teal-500" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                      settings.allowRegister ? "translate-x-6" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    积分充值兑换比例（1 元 = N 积分）
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settings.creditsPerYuan}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        creditsPerYuan: Math.max(1, Number(e.target.value) || 10),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-4 py-3 font-mono text-base outline-none focus:border-teal-400 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    新用户注册赠送积分（0 为不赠送）
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.registerBonusCredits}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        registerBonusCredits: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-4 py-3 font-mono text-base outline-none focus:border-teal-400 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    主体图附加积分（每张，0 为不加价）
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.subjectExtraCredits}
                    onChange={(e) =>
                      setSettings({ ...settings, subjectExtraCredits: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-4 py-3 font-mono text-base outline-none focus:border-teal-400 focus:bg-white"
                  />
                  <p className="mt-1 text-xs text-slate-500">使用主体图时每张额外加收</p>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    生图任务超时时间（秒，30~1800）
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={1800}
                    value={settings.taskTimeoutSeconds}
                    onChange={(e) =>
                      setSettings({ ...settings, taskTimeoutSeconds: Number(e.target.value) || 300 })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-4 py-3 font-mono text-base outline-none focus:border-teal-400 focus:bg-white"
                  />
                  <p className="mt-1 text-xs text-slate-500">超时判为失败并全额退款</p>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">站点品牌名称</label>
                <input
                  type="text"
                  value={settings.siteName}
                  onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-4 py-3 text-sm outline-none focus:border-teal-400 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  充值公告
                </label>
                <textarea
                  rows={4}
                  value={settings.rechargeNotice}
                  onChange={(e) => setSettings({ ...settings, rechargeNotice: e.target.value })}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-[#f8fcfb] px-4 py-3 text-sm leading-relaxed outline-none focus:border-teal-400 focus:bg-white"
                />
              </div>

              {/* Dedicated AI Distillation & Web-Research Model Settings */}
              <div className="space-y-4 rounded-2xl border border-sky-200/80 bg-[#f5fbfd] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      后台 AI 提炼 / 联网检索专用模型
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      用于样图提炼和场景规范生成
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={fetchingResearchModels || channels.length === 0}
                    onClick={async () => {
                      const chId = settings.researchChannelId || channels[0]?.id;
                      if (!chId) return;
                      setFetchingResearchModels(true);
                      try {
                        const res = await fetch("/api/test-connection", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ channelId: chId }),
                        });
                        const data = await res.json();
                        if (data.ok && Array.isArray(data.allModels)) {
                          const imgSet = new Set(data.imageModels || []);
                          setResearchModelsPool(
                            data.allModels.filter((m: string) => !imgSet.has(m))
                          );
                        }
                      } finally {
                        setFetchingResearchModels(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-50"
                  >
                    {fetchingResearchModels ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    拉取渠道可用模型
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      渠道（留空用默认）
                    </label>
                    <select
                      value={settings.researchChannelId}
                      onChange={(e) =>
                        setSettings({ ...settings, researchChannelId: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-400"
                    >
                      <option value="">默认渠道</option>
                      {channels.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.baseUrl})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      指定提炼 / 检索模型 ID（留空则用渠道辅助模型）
                    </label>
                    <input
                      type="text"
                      value={settings.researchModelId}
                      onChange={(e) =>
                        setSettings({ ...settings, researchModelId: e.target.value })
                      }
                      placeholder="例：gpt-6.2-astra 或更高级搜索模型"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm outline-none focus:border-teal-400"
                    />
                  </div>
                </div>

                {researchModelsPool.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {researchModelsPool.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSettings({ ...settings, researchModelId: m })}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-xs transition ${
                          settings.researchModelId === m
                            ? "border-teal-500 bg-teal-500 text-white"
                            : "border-sky-200 bg-white text-slate-700 hover:border-teal-400 hover:bg-teal-50"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-8 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-500/20 hover:from-teal-600 hover:to-sky-600"
                >
                  保存全部系统设置
                </button>
              </div>
            </form>
          )}
        </main>
      </div>

      {/* ==================== MODAL: ADD / EDIT CHANNEL ==================== */}
      {channelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleAddChannel}
            className="w-full max-w-xl space-y-5 rounded-3xl border border-teal-100 bg-white p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-base font-bold text-slate-900">
                <KeyRound className="h-5 w-5 text-teal-500" />
                {editingChannelId ? "编辑上游 API 渠道" : "新增上游 API 渠道"}
              </div>
              <button
                type="button"
                onClick={() => setChannelModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">渠道名称</label>
                <input
                  type="text"
                  required
                  placeholder="例：主中转站 A"
                  value={newChannel.name}
                  onChange={(e) => setNewChannel({ ...newChannel, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 text-sm outline-none focus:border-teal-400 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  辅助识图/润色模型（需聊天视觉模型）
                </label>
                <input
                  type="text"
                  placeholder="例：gpt-4o / gpt-4o-mini / gpt-5"
                  value={newChannel.chatModel}
                  onChange={(e) => setNewChannel({ ...newChannel, chatModel: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-teal-400 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Base URL（OpenAI 兼容地址）
              </label>
              <input
                type="text"
                required
                placeholder="https://your-relay.com/v1"
                value={newChannel.baseUrl}
                onChange={(e) => setNewChannel({ ...newChannel, baseUrl: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-teal-400 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                API Key（AES-256 加密入库{editingChannelId ? "，留空则保持原 Key 不变" : ""}）
              </label>
              <input
                type="password"
                required={!editingChannelId}
                placeholder={editingChannelId ? "留空保持原 Key 不变，或输入新 Key 替换" : "sk-..."}
                value={newChannel.apiKey}
                onChange={(e) => setNewChannel({ ...newChannel, apiKey: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-teal-400 focus:bg-white"
              />
            </div>

            {channelTestMsg && (
              <div className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3.5 text-xs text-teal-800">
                <div>{channelTestMsg}</div>
                {discoveredChatModels.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] font-semibold text-teal-900">
                      可选的聊天/识图模型（点击自动填入「辅助识图/润色模型」）：
                    </div>
                    <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                      {discoveredChatModels.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setNewChannel((prev) => ({ ...prev, chatModel: m }))}
                          className={`rounded border px-2 py-0.5 font-mono text-[11px] transition ${
                            newChannel.chatModel === m
                              ? "border-teal-500 bg-teal-500 text-white"
                              : "border-teal-200 bg-white text-teal-700 hover:bg-teal-100"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleTestNewChannel}
                disabled={testingChannel}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-700 hover:bg-teal-100/70 disabled:opacity-50"
              >
                {testingChannel ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                测试连通性 & 拉取识图模型
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
              >
                {editingChannelId ? "保存修改" : "加密保存渠道"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: BATCH ADD MODEL PRICING ==================== */}
      {modelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleAddModel}
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-7 py-5">
              <div className="flex items-center gap-2.5 text-base font-bold text-slate-900">
                <Cpu className="h-5 w-5 text-sky-500" />
                批量上架生图模型与积分定价
              </div>
              <button
                type="button"
                onClick={() => setModelModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-7 py-5">
              {/* Channel Selector */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-600">
                    1. 选择上游 API 渠道
                  </label>
                  <button
                    type="button"
                    disabled={!selectedModelChannelId || fetchingChannelModels}
                    onClick={() => fetchModelsForChannel(selectedModelChannelId)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 transition hover:bg-teal-100 disabled:opacity-50"
                  >
                    {fetchingChannelModels ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    重新拉取模型
                  </button>
                </div>
                <select
                  required
                  value={selectedModelChannelId}
                  onChange={(e) => setSelectedModelChannelId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 text-sm outline-none focus:border-teal-400 focus:bg-white"
                >
                  <option value="">-- 请选择渠道 --</option>
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.baseUrl})
                    </option>
                  ))}
                </select>
              </div>

              {/* Fetched Models Multi-Picker */}
              <div className="rounded-2xl border border-teal-100 bg-[#f6fbfa] p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    2. 选择模型（可多选）
                  </span>
                  {channelAllModels.length > 0 && (
                    <div className="flex items-center gap-1.5 text-[11px]">
                      {channelImageModels.length > 0 && (
                        <button
                          type="button"
                          onClick={handleStageAllImageModels}
                          className="rounded-md border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-700 hover:bg-sky-100"
                        >
                          + 全部加入推荐生图
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAllFetchedModels(false)}
                        className={`rounded-md px-2 py-0.5 font-medium transition ${
                          !showAllFetchedModels
                            ? "bg-teal-500 text-white"
                            : "bg-white text-slate-500 hover:text-teal-700"
                        }`}
                      >
                        推荐生图 ({channelImageModels.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAllFetchedModels(true)}
                        className={`rounded-md px-2 py-0.5 font-medium transition ${
                          showAllFetchedModels
                            ? "bg-teal-500 text-white"
                            : "bg-white text-slate-500 hover:text-teal-700"
                        }`}
                      >
                        全部 ({channelAllModels.length})
                      </button>
                    </div>
                  )}
                </div>

                {fetchingChannelModels ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-xs text-teal-700">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    拉取中...
                  </div>
                ) : fetchModelsError ? (
                  <div className="text-xs text-rose-600">{fetchModelsError}</div>
                ) : channelAllModels.length === 0 ? (
                  <div className="text-xs text-slate-400">
                    未拉取到模型列表，点击下方「+ 手动添加一行」自由填写
                  </div>
                ) : (
                  <>
                    {channelAllModels.length > 8 && (
                      <div className="relative mb-2.5">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={modelPickerSearch}
                          onChange={(e) => setModelPickerSearch(e.target.value)}
                          placeholder="搜索模型关键词（如 image / flux / dall-e）..."
                          className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-teal-400"
                        />
                      </div>
                    )}
                    <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-1">
                      {(showAllFetchedModels ? channelAllModels : channelImageModels)
                        .filter((id) =>
                          id.toLowerCase().includes(modelPickerSearch.trim().toLowerCase())
                        )
                        .map((id) => {
                          const isAdded = stagedModels.some((m) => m.modelId === id);
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => handleToggleStagedModel(id)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                                isAdded
                                  ? "border-teal-500 bg-teal-500 text-white shadow-xs"
                                  : "border-teal-200/80 bg-white text-slate-700 hover:border-teal-400 hover:bg-teal-50"
                              }`}
                            >
                              {isAdded ? "✓ " : "+ "}
                              {id}
                            </button>
                          );
                        })}
                    </div>
                  </>
                )}
              </div>

              {/* Staged Records Table */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    3. 待保存（{stagedModels.length} 条）
                  </span>
                  <button
                    type="button"
                    onClick={handleAddEmptyStagedRow}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    手动添加一行
                  </button>
                </div>

                {stagedModels.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-teal-200 bg-[#f8fcfb] py-8 text-center text-xs text-slate-400">
                    从上方选择模型，或手动添加一行
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-[#f7fbfa] text-[11px] font-semibold text-slate-500">
                        <tr>
                          <th className="px-3 py-2.5">上游模型 ID</th>
                          <th className="px-3 py-2.5">前端展示名称</th>
                          <th className="w-24 px-3 py-2.5">标准(积分)</th>
                          <th className="w-24 px-3 py-2.5">高清(积分)</th>
                          <th className="w-24 px-3 py-2.5">超清(积分)</th>
                          <th className="w-12 px-3 py-2.5 text-center">删</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {stagedModels.map((item) => (
                          <tr key={item.key}>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                required
                                value={item.modelId}
                                onChange={(e) =>
                                  setStagedModels((prev) =>
                                    prev.map((r) =>
                                      r.key === item.key ? { ...r, modelId: e.target.value } : r
                                    )
                                  )
                                }
                                placeholder="gpt-image-2.6"
                                className="w-full rounded-lg border border-slate-200 bg-[#f8fcfb] px-2.5 py-1.5 font-mono text-xs outline-none focus:border-teal-400 focus:bg-white"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                required
                                value={item.displayName}
                                onChange={(e) =>
                                  setStagedModels((prev) =>
                                    prev.map((r) =>
                                      r.key === item.key
                                        ? { ...r, displayName: e.target.value }
                                        : r
                                    )
                                  )
                                }
                                placeholder="展示给用户的名称"
                                className="w-full rounded-lg border border-slate-200 bg-[#f8fcfb] px-2.5 py-1.5 text-xs outline-none focus:border-teal-400 focus:bg-white"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                value={item.priceStandard}
                                onChange={(e) =>
                                  setStagedModels((prev) =>
                                    prev.map((r) =>
                                      r.key === item.key
                                        ? { ...r, priceStandard: Number(e.target.value) || 0 }
                                        : r
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-slate-200 bg-[#f8fcfb] px-2 py-1.5 font-mono text-xs outline-none focus:border-teal-400 focus:bg-white"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                value={item.priceHd}
                                onChange={(e) =>
                                  setStagedModels((prev) =>
                                    prev.map((r) =>
                                      r.key === item.key
                                        ? { ...r, priceHd: Number(e.target.value) || 0 }
                                        : r
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-slate-200 bg-[#f8fcfb] px-2 py-1.5 font-mono text-xs outline-none focus:border-teal-400 focus:bg-white"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                value={item.priceUltra}
                                onChange={(e) =>
                                  setStagedModels((prev) =>
                                    prev.map((r) =>
                                      r.key === item.key
                                        ? { ...r, priceUltra: Number(e.target.value) || 0 }
                                        : r
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-slate-200 bg-[#f8fcfb] px-2 py-1.5 font-mono text-xs outline-none focus:border-teal-400 focus:bg-white"
                              />
                            </td>
                            <td className="px-3 py-2 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setStagedModels((prev) => prev.filter((r) => r.key !== item.key))
                                }
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 bg-[#f8fcfb] px-7 py-4">
              <span className="text-xs text-slate-500">
                已准备 <strong className="font-mono text-teal-700">{stagedModels.length}</strong>{" "}
                条模型定价记录
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setModelModalOpen(false)}
                  className="rounded-xl px-4 py-2.5 text-sm text-slate-500 hover:bg-slate-200/60"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={stagedModels.length === 0}
                  className="rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-6 py-2.5 text-sm font-semibold text-white shadow-md disabled:opacity-50"
                >
                  确认保存并上架 ({stagedModels.length})
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: CREATE USER ==================== */}
      {createUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateUser}
            className="w-full max-w-md space-y-4 rounded-3xl border border-teal-100 bg-white p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">手动新建用户账号</h3>
              <button
                type="button"
                onClick={() => setCreateUserModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <input
              type="text"
              required
              placeholder="用户昵称"
              value={newUserForm.username}
              onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 text-sm outline-none focus:border-teal-400"
            />
            <input
              type="email"
              required
              placeholder="邮箱地址"
              value={newUserForm.email}
              onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 text-sm outline-none focus:border-teal-400"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="初始登录密码（至少 6 位）"
              value={newUserForm.password}
              onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2.5 text-sm outline-none focus:border-teal-400"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-500">初始赠送积分</label>
                <input
                  type="number"
                  min={0}
                  value={newUserForm.initialCredits}
                  onChange={(e) =>
                    setNewUserForm({
                      ...newUserForm,
                      initialCredits: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2 font-mono text-sm outline-none focus:border-teal-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">账号角色</label>
                <select
                  value={newUserForm.role}
                  onChange={(e) =>
                    setNewUserForm({
                      ...newUserForm,
                      role: e.target.value as "USER" | "ADMIN",
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3.5 py-2 text-sm outline-none focus:border-teal-400"
                >
                  <option value="USER">普通用户</option>
                  <option value="ADMIN">管理员</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateUserModalOpen(false)}
                className="rounded-xl px-4 py-2.5 text-sm text-slate-500 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
              >
                确认创建
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: ADJUST CREDITS ==================== */}
      {creditModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleAdjustCredits}
            className="w-full max-w-md space-y-5 rounded-3xl border border-teal-100 bg-white p-7 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-slate-900">
              调整积分：{creditModalUser.username}
            </h3>
            <p className="text-sm text-slate-500">
              当前余额：
              <span className="font-mono font-bold text-teal-600">
                {creditModalUser.credits}
              </span>{" "}
              积分（负数为扣减）
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                变动积分数量
              </label>
              <input
                type="number"
                required
                value={creditDelta}
                onChange={(e) => setCreditDelta(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-4 py-2.5 font-mono text-base outline-none focus:border-teal-400"
              />
              <div className="mt-2.5 flex gap-2">
                {[100, 500, 1000, -100].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setCreditDelta(v)}
                    className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 font-mono text-xs font-semibold text-teal-700 hover:bg-teal-100"
                  >
                    {v > 0 ? `+${v}` : v}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">账单备注</label>
              <input
                type="text"
                value={creditRemark}
                onChange={(e) => setCreditRemark(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-4 py-2.5 text-sm outline-none focus:border-teal-400"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreditModalUser(null)}
                className="rounded-xl px-4 py-2.5 text-sm text-slate-500 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
              >
                确认入账
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed right-6 bottom-6 z-50 flex items-center gap-2.5 rounded-2xl border border-teal-200 bg-white px-5 py-3 text-sm font-medium text-teal-800 shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-teal-500" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
