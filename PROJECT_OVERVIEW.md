# PrismCraft Studio · 多行业 AI 图像生成 SaaS 平台功能与架构全景文档

> 本文档完整梳理了当前项目的产品定位、技术架构、数据库模型、前后端核心功能模块、API 清单、计费与异步任务机制，以及预留扩展点，便于代码评审、二次开发或交由其他 AI 进行架构分析与优化建议。

---

## 1. 产品定位与整体概览

**PrismCraft Studio** 是一款面向商业化运营的 **多用户、多行业 AI 图像生成 SaaS 平台**（当前采用清新淡薄荷绿 + 天空蓝浅色 UI）。

核心特点：
- **服务端统一托管上游 API 渠道池**：管理员在后台配置多个 OpenAI 兼容中转站，API Key 采用 `AES-256-GCM` 加密存储，前端用户完全不可见。
- **积分计费与资金安全**：按「模型 × 画质档位 × 并发张数」实时扣减积分，采用 SQLite 事务原子预扣 + 上游失败/部分失败自动全额或按比例退款。
- **100% 后台动态驱动的内容体系**：一级行业类目、二级细分场景、行业参考素材库、专业构图预设模板全部入库管理，支持随时新增、编辑、启停与删除。
- **双模式创作 + 异步多任务**：支持「普通模式（模板表单 + 素材库驱动）」与「专业模式（可视化拖拽构图画板）」，点击生成秒级创建后台异步任务，不阻塞用户连续提交多任务。

---

## 2. 技术栈与存储架构

| 层级 | 技术选型 | 说明 |
| :--- | :--- | :--- |
| **全栈框架** | Next.js 16.5 (App Router + Turbopack) + React 19 + TypeScript | 前后端一体，API Routes 承担认证、计费、代理与异步任务调度 |
| **UI 与样式** | Tailwind CSS v4 + Lucide React | 淡薄荷绿 + 天空蓝清新商业化设计语言 |
| **数据库** | Node.js 24 原生 `node:sqlite` (`DatabaseSync`, WAL 模式) | 零外部数据库依赖，单文件 `data/prismcraft.db`，支持同步 ACID 事务 |
| **认证与加密** | `jose` (HS256 JWT HTTP-Only Cookie) + `bcryptjs` + Node `crypto` (`aes-256-gcm`) | 14 天登录态 Cookie，服务端实时校验用户封禁状态与 RBAC 角色 |
| **图片存储** | 本地磁盘分层目录 (`data/uploads/YYYY-MM/` & `data/uploads/materials/`) | 通过受鉴权的 `/api/assets/[id]` 与 `/api/materials/image/[id]` 提供访问，后续可平滑切换 OSS / Cloudflare R2 |
| **前端辅助** | Dexie.js (个人自定义模板本地保存) + JSZip (画廊多选批量打包 ZIP 下载) | — |

---

## 3. 页面路由与用户流转

| 路由 | 权限 | 功能定位 |
| :--- | :--- | :--- |
| `/` | 公开 | **官网首页**：展示后台已启用的行业类目、专业画板亮点、实时积分兑换比例；未登录显示「登录 / 免费注册」，已登录显示「进入工作台 / 管理后台」 |
| `/login` | 公开 | **独立登录页**：左右分栏商业登录页，登录成功后自动跳转 `/studio`（已登录访问自动重定向至 `/studio`） |
| `/register` | 受后台开关控制 | **独立注册页**：受系统设置 `allow_register` 控制，展示新用户注册赠送积分，注册后自动登录并跳转 `/studio` |
| `/studio` | 登录用户 | **AI 图像生成工作台**：服务端校验登录态（未登录自动重定向 `/login`），包含按类目严格物理隔离的创作区、作品画廊与异步任务列表 |
| `/admin` | 仅 `ADMIN` | **全宽企业级管理员控制台**：运营概览、API 渠道池、批量模型定价、行业与场景库、可视化构图预设模板、用户与余额管理、系统设置 |

---

## 4. 数据库表结构（SQLite · 共 12 张表）

数据库初始化与增量迁移位于 `src/lib/server/sqlite.ts`（当前 `SCHEMA_VERSION = 5`）：

1. **`users`**：用户信息（`id, username, email, password_hash, role[USER/ADMIN], status[ACTIVE/BANNED], credits, total_recharged, total_consumed, created_at`）。首次启动自动初始化管理员账号 `admin@prismcraft.local` / `admin123456`。
2. **`system_settings`**：全局键值配置，包含：
   - `allow_register`（注册开关）
   - `credits_per_yuan`（充值兑换比例，如 `1元 = 10积分`）
   - `register_bonus_credits`（新用户注册赠送积分）
   - `site_name`（站点品牌名）
   - `recharge_notice`（前台人工充值公告）
   - `research_channel_id` / `research_model_id`（后台 AI 提炼与联网检索专用渠道及单模型）
3. **`api_channels`**：上游 OpenAI 兼容中转站渠道池（`id, name, base_url, encrypted_api_key, chat_model, enabled, priority, created_at`）。
4. **`model_pricings`**：上架的生图模型与三档画质积分定价（`id, channel_id, display_name, model_id, price_standard, price_hd, price_ultra, enabled, sort_order, created_at`）。
5. **`transactions`**：不可篡改的积分账单流水（`id, user_id, type[RECHARGE/CONSUME/REFUND/ADMIN_ADJUST/BONUS], amount, balance_after, ref_id, remark, created_at`）。
6. **`generation_tasks`**：异步生图任务队列记录（`id, user_id, model_pricing_id, model_id, model_display_name, industry, preset_name, mode, aspect_ratio, quality, raw_prompt, status[PENDING/RUNNING/SUCCESS/PARTIAL/FAILED], requested_count, succeeded_count, total_charged, refunded_amount, error_message, created_at, finished_at`）。
7. **`image_assets`**：生成的作品元数据与本地文件路径（`id, task_id, user_id, file_path, mime_type, raw_prompt, compiled_prompt, revised_prompt, negative_prompt, industry, preset_id, preset_name, aspect_ratio, resolved_size, quality, style_id, model_id, field_values_json, mode, layout_regions_json, favorite, created_at`）。
8. **`recharge_orders`**：预留的在线支付充值订单表（`id, user_id, provider[alipay/wechat/epay], amount_fen, credits, status, trade_no, created_at, paid_at`）。
9. **`industry_categories`**：动态一级行业类目（`id, name, short_name, description, icon, enabled, sort_order, created_at`）。
10. **`material_collections`**：统一的二级细分场景 & 行业素材库表（`id, industry, name, description, default_aspect_ratio, default_style_id, prompt_hint, style_summary_zh, style_dna_en, use_native_reference, enabled, last_distilled_at, distilled_count, fields_json, prompt_template, sort_order, created_at`）。
11. **`material_items`**：素材集下的参考样图记录（`id, collection_id, file_path, mime_type, label, is_primary, created_at`）。
12. **`layout_presets`**：专业模式的可视化构图预设模板（`id, name, industry, aspect_ratio, scene_hint, regions_json, enabled, sort_order, created_at`）。

---

## 5. 核心功能模块详解

### 5.1 创作工作台（`/studio`）
- **顶级类目严格物理隔离**：顶部切换行业类目（如电商视觉、自媒体运营、旅游视觉）后，左侧的细分场景、专业构图预设，以及右侧的「作品画廊」和「任务列表」全部严格限定在当前类目内，互不串台。
- **双模式创作**：
  - **普通模式（模板表单）**：
    - 紧凑下拉框选择当前行业的细分场景（带 `[素材库·N图]` 或 `[我的模板]` 标识）。
    - 动态渲染该场景的结构化表单，支持一键「存为我的模板」。
    - **风格参考优先级**：`用户自己上传的参考样图风格 > 后台素材库预提炼的视觉规范（零额外识图 Token） > 场景基础提示词`。
  - **专业模式（构图画板）**：
    - 完全隔离普通模式的素材库规范与表单残留，避免版式打架。
    - 画幅比例选择器（`1:1`、`3:4`、`4:3`、`16:9`、`9:16`）紧贴画板正上方，切换画幅实时联动。
    - 支持一键套用后台管理的专业构图预设，在带三分法九宫格的画板内自由拖拽移动、缩放 5 种区域框：**`前景 / 近景`、`中景 / 主体`、`远景 / 背景`、`文案 / 标题区`、`纯留白区`**。
    - 空间编译器自动把每个框体的百分比坐标、面积占比、景深层级及文案渲染指令编译为精准的空间构图 Prompt。
- **参考样图学习（用户自定义）**：支持用户上传 1~3 张样图，前端 Canvas 压缩后调用视觉模型提取色调、光影与构图基因（Style DNA）。
- **生图参数与实时计价**：
  - 选择后台已上架的生图模型，切换画质档位（标准 / 高清 HD / 超清精细）与生成张数（1~4 张并发），底部按钮实时显示本次需消耗的总积分。
  - 支持视觉风格标签、负向提示词、AI 提示词自动润色/中译英开关、以及最终编译 Prompt 实时预览。

### 5.2 异步多任务队列与任务列表
- **非阻塞并发提交**：点击「立即生成」后，`/api/generate` 在 SQLite 事务中原子校验余额、预扣积分、写入 `RUNNING` 任务并立即返回 `202 Accepted`，前端按钮瞬间恢复可点，支持连续发起多个任务（单用户默认上限 5 个并发进行中任务）。
- **后台执行与自动退款**：Node.js 后台异步并发调用上游接口、落盘保存图片；若全部或部分失败，自动按失败张数退还积分并写入 `REFUND` 流水，更新任务状态为 `SUCCESS` / `PARTIAL` / `FAILED`。
- **任务列表面板（`TaskListPanel`）**：
  - 按状态筛选（全部 / 生成中 / 已完成 / 异常退款）。
  - 每条任务展示可一键复制的 **任务 ID（`ID: tsk_xxxx`）**、状态与耗时、类目/场景/模型/画幅/画质/模式快照、预扣与实扣/退款积分、失败原因、内嵌成果缩略图（点击大图预览）以及一键「复用此任务参数（Remix）」。
  - 仅在存在进行中任务时以 2.5 秒间隔智能轮询 `/api/tasks`，任务完成自动刷新画廊与右上角余额，无进行中任务时自动停止轮询。

### 5.3 作品画廊与资产管理
- 展示当前类目的云端持久化作品，支持收藏、大图元数据预览（含模型、分辨率、编译词、模型修订词、一键复制）、一键复用参数（Remix，支持完整还原专业模式画板框体与画面基调）、单张原图下载、多选批量打包 ZIP 下载、删除记录（同步清理本地磁盘文件）。

### 5.4 管理员后台（`/admin`）
1. **运营概览**：注册用户数、累计生图数、累计入账/消耗积分、活跃渠道与模型数、汇率与注册状态。
2. **API 渠道池管理**：新增/编辑/启停/删除 OpenAI 兼容中转站，支持测试连通性并自动拉取可用聊天/识图模型。
3. **生图模型定价（批量上架）**：选择渠道后自动拉取上游模型列表（区分「推荐生图」与「全部模型」，支持搜索），支持多选逐条加入待保存记录表、表内逐行改名与配置三档画质积分、一次事务批量上架。
4. **行业与场景库管理（统一动态驱动）**：
   - 一级行业类目增删改、图标/排序设置、一键启停（实时控制官网与工作台显示）。
   - 二级细分场景增删改、默认画幅、启停控制、预留「原生垫图参考」开关。
   - **双来源风格规范提炼**：
     - **从样图提炼**：批量上传最多 20 张参考样图，支持标星「主参考图」，一键调用视觉模型提炼中文总结 + 英文 Style DNA 存入数据库。
     - **AI 检索自动生成（零样图冷启动）**：无需上传样图，结合轻量联网检索与指定旗舰大模型，根据场景名（如“Facebook 广告宣传图”）及补充要求自动生成视觉规范、Style DNA、推荐画幅与简介。
5. **构图预设模板管理**：内置可视化拖拽画板，支持新建、编辑、关联推荐行业、设置默认画幅、启停与删除专业模式构图预设。
6. **用户与余额管理**：搜索用户、查看余额与收支汇总、手动新建用户、一键人工加款/扣减积分（强制留痕写账单）、封禁/解封账号。
7. **注册与系统设置**：全局开放/关闭注册开关、设置充值兑换比例（`1元 = N积分`）、新用户注册赠送积分、站点名称、充值公告、以及**后台 AI 提炼/联网检索专用渠道与单模型配置**。

---

## 6. 后端 API 接口清单

| 模块 | 路径 | 方法 | 说明 |
| :--- | :--- | :--- | :--- |
| **认证** | `/api/auth/register` | `POST` | 注册新账号（校验全局注册开关 + 自动发放注册赠礼积分） |
| | `/api/auth/login` | `POST` | 邮箱密码登录，签发 HTTP-Only JWT Cookie |
| | `/api/auth/logout` | `POST` | 退出登录，清除 Cookie |
| | `/api/auth/me` | `GET` | 获取当前登录用户信息与公开站点配置 |
| **前台目录与业务** | `/api/catalog` | `GET` | 获取已启用的动态行业类目、细分场景（含预提炼风格基因）与构图预设 |
| | `/api/models` | `GET` | 获取已上架生图模型及三档画质积分单价（不含上游密钥） |
| | `/api/generate` | `POST` | 原子预扣积分并创建异步生图任务（返回 `202`），后台异步出图与失败退款 |
| | `/api/tasks` | `GET` | 查询当前用户的最近 50 条任务及内嵌作品、最新余额 |
| | `/api/assets` | `GET / PATCH / DELETE` | 获取云端作品列表、收藏切换、删除作品及磁盘文件 |
| | `/api/assets/[id]` | `GET` | 鉴权后读取本地磁盘图片流 |
| | `/api/materials/image/[id]` | `GET` | 鉴权后读取素材库样图 |
| | `/api/analyze-reference` | `POST` | 用户自定义上传参考样图的 Vision 风格提取 |
| | `/api/account/transactions` | `GET` | 查询当前用户积分收支账单明细 |
| **支付预留** | `/api/payment/create` | `POST` | 创建充值订单并调用预留支付适配器（Alipay / WeChat / Epay） |
| | `/api/payment/notify/[provider]` | `POST` | 预留的第三方支付异步验签回调入口 |
| **管理员后台** | `/api/admin/overview` | `GET` | 后台运营统计概览 |
| | `/api/admin/channels` | `GET / POST / PATCH / DELETE` | 上游 API 渠道池 CRUD（Key 加密） |
| | `/api/test-connection` | `POST` | 测试上游渠道连通性并拉取生图/聊天模型列表 |
| | `/api/admin/models` | `GET / POST / PATCH / DELETE` | 生图模型定价 CRUD（`POST` 支持事务批量上架） |
| | `/api/admin/categories` | `GET / POST / PATCH / DELETE` | 动态一级行业类目 CRUD |
| | `/api/admin/materials` | `GET / POST / PATCH / DELETE` | 动态二级细分场景 / 素材集 CRUD |
| | `/api/admin/materials/items` | `POST / PATCH / DELETE` | 素材样图批量上传、标星主参考、删除 |
| | `/api/admin/materials/distill` | `POST` | 基于上传样图调用视觉模型提炼风格基因存库 |
| | `/api/admin/materials/research` | `POST` | 零样图 AI 联网检索 + 大模型合成场景视觉规范 |
| | `/api/admin/layouts` | `GET / POST / PATCH / DELETE` | 专业模式构图预设模板 CRUD |
| | `/api/admin/users` | `GET / POST / PATCH` | 用户列表搜索、手动建号、封禁/解封、人工调余额 |
| | `/api/admin/settings` | `GET / PATCH` | 全局注册开关、积分比例、公告及专用提炼模型设置 |

---

## 7. 核心目录结构

```text
e:\AI_Tool\image\
├── data/                                # 运行时数据目录（已加入 .gitignore）
│   ├── prismcraft.db                    # SQLite 数据库
│   ├── .app_secret                      # 本地自动生成的加密密钥（生产建议用环境变量 APP_SECRET）
│   └── uploads/                         # 本地持久化图片与行业素材库原图
├── src/
│   ├── types/
│   │   ├── studio.ts                    # 前后端共享 TypeScript 类型定义
│   │   └── node-sqlite.d.ts             # Node 24 原生 node:sqlite 类型声明
│   ├── lib/
│   │   ├── server/
│   │   │   ├── sqlite.ts                # 数据库 Schema 初始化、增量迁移与种子数据
│   │   │   ├── auth.ts                  # JWT Cookie 鉴权、requireUser / requireAdmin
│   │   │   ├── crypto.ts                # AES-256-GCM 密钥加解密与脱敏
│   │   │   ├── storage.ts               # 本地磁盘图片读写与删除封装
│   │   │   └── payment.ts               # 支付宝 / 微信 / 易支付适配器预留
│   │   ├── styles.ts                    # 画幅比例、画质档位、视觉风格预设
│   │   ├── templates.ts                 # 初始内置行业场景种子定义
│   │   ├── layout-presets.ts            # 初始构图预设与空间布局 Prompt 编译器
│   │   ├── prompt-compiler.ts           # 普通模式与专业模式 Prompt 编译器
│   │   └── db.ts                        # 前端 Dexie IndexedDB（仅存个人自定义模板）
│   ├── components/
│   │   ├── ImageStudio.tsx              # 主工作台（按类目严格隔离 + 异步轮询）
│   │   ├── IndustryForm.tsx             # 普通模式下拉场景选择 + 动态表单
│   │   ├── ProLayoutCanvas.tsx          # 专业模式交互式拖拽缩放构图画板
│   │   ├── ReferenceStylePanel.tsx      # 用户自定义参考样图上传与风格提取
│   │   ├── ParameterPanel.tsx           # 画幅/画质/数量/风格/润色/负向词面板
│   │   ├── GalleryGrid.tsx              # 作品画廊与多选批量 ZIP 导出
│   │   ├── TaskListPanel.tsx            # 异步任务列表（带可复制 Task ID 与积分退款明细）
│   │   ├── ImageLightbox.tsx            # 全屏作品预览与元数据溯源
│   │   ├── BillingModal.tsx             # 积分钱包、充值下单与消费流水弹窗
│   │   ├── AdminMaterialLibrary.tsx     # 后台「行业与场景库」管理组件
│   │   └── AdminLayoutPresets.tsx       # 后台可视化「构图预设模板」编辑器
│   └── app/
│       ├── page.tsx                     # 官网首页
│       ├── login/page.tsx               # 独立登录页
│       ├── register/page.tsx            # 独立注册页
│       ├── studio/page.tsx              # 受保护的生图工作台入口
│       ├── admin/page.tsx               # 管理员控制台
│       └── api/...                      # 全部后端 API Routes
└── next.config.ts                       # Next.js 配置（含 devIndicators: false）
```

---

## 8. 部署说明与后续可扩展方向

### 服务器部署要点
- **运行环境**：Node.js 24+（直接使用原生 `node:sqlite`，无需安装额外数据库服务或编译原生插件）。
- **推荐环境变量（`.env.local`）**：
  - `APP_SECRET`：至少 32 位随机字符串（用于 JWT 签名与上游 API Key 加密）
  - `INIT_ADMIN_EMAIL` / `INIT_ADMIN_PASSWORD`：首次建库时的初始管理员账密
  - `FORCE_HTTPS=true`：若站点启用 HTTPS 时开启 Secure Cookie
- **数据备份**：只需定时备份 `data/` 目录（`prismcraft.db` + `uploads/`）即可完整保留所有用户、账单、素材库与作品。

### 已预留的后续演进方向
1. **原生垫图参考（`/v1/images/edits`）**：后台每个细分场景已预留 `use_native_reference` 开关与主参考图星标，后续可直接把标星样图以 `multipart/form-data` 传给支持 edits 的生图模型。
2. **在线支付闭环**：已建好 `recharge_orders` 表、`src/lib/server/payment.ts` 与 `/api/payment/notify/[provider]` 回调路由，填入支付宝/微信/易支付商户密钥并补全验签逻辑即可上线自动充值。
3. **云对象存储与多节点扩展**：`src/lib/server/storage.ts` 封装了统一读写接口，后续用户量大时可平滑替换为阿里云 OSS / Cloudflare R2，并将 SQLite 迁至 PostgreSQL。
4. **后台任务队列持久化增强**：当前异步任务运行在 Node.js 进程内，若服务器重启时有尚未完成的 `RUNNING` 任务，后续可增加启动自检自动将其标记为 `FAILED` 并触发全额退款（或接入 BullMQ / Redis）。
