# PrismCraft Studio

多用户 AI 图像生成工作台与管理后台（Next.js 16 + React 19 + Node.js 24 `node:sqlite`）。

## 主要功能
- **多用户与积分计费**：注册登录、余额与账单流水、异步任务预扣费、失败/超时自动退款、管理员人工充值。
- **统一行业归属体系**：后台以「行业大类」为顶层分类，**场景库、视觉风格、构图预设、生图模型**均支持「全部行业（通用）/ 单选 / 多选行业」，并支持**批量设置适用行业**。
- **双模式工作台**：
  - **普通模式**：按场景表单生成、支持上传主体图（商品/人物保持外观不变）、画面文字添加、风格参考图提取。
  - **专业模式**：可视化构图画板，拖拽与缩放前景/主体/背景/文案/留白区域。
- **渠道与模型管理**：OpenAI 兼容 API 渠道池（AES-256-GCM 加密存储 Key）、按模型与清晰度档位独立配置上游参数与积分定价。

---

## 一键 Docker 部署

需要安装 Docker 与 Docker Compose（v2）。

```bash
git clone https://github.com/xiaomonk88/prismcraft-studio.git
cd prismcraft-studio
cp .env.example .env
# 可选：编辑 .env 修改端口、APP_SECRET 或初始管理员账号密码
docker compose up -d --build
```

启动后访问：
- 前台首页：`http://你的服务器IP:3000`
- 生图工作台：`http://你的服务器IP:3000/studio`
- 管理后台：`http://你的服务器IP:3000/admin`

### 默认管理员账号
- 邮箱：`admin@prismcraft.local`
- 密码：`admin123456`（若未修改默认密码，首次登录会强制修改）

### 数据持久化与更新
- SQLite 数据库、自动生成的密钥文件与所有上传/生成图片均持久化在 Docker Volume `prismcraft_data`（容器内路径 `/app/data`）。
- 升级到最新版本：
  ```bash
  git pull
  docker compose up -d --build
  ```

---

## 本地开发

需要 **Node.js 24+**（依赖内置 `node:sqlite`）。

```bash
npm install
npm run dev
```
