import fs from "fs";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { DatabaseSync } from "node:sqlite";
import { BUILTIN_PRESETS } from "@/lib/templates";
import { LAYOUT_PRESETS } from "@/lib/layout-presets";
import { STYLE_PRESETS } from "@/lib/styles";

// Override with PRISMCRAFT_DATA_DIR to keep the database/uploads outside the app directory
const DATA_DIR = process.env.PRISMCRAFT_DATA_DIR || path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "prismcraft.db");

const SCHEMA_VERSION = 9;

declare global {
  var __prismcraftSqlite: DatabaseSync | undefined;
  var __prismcraftSchemaVersion: number | undefined;
}

const DEFAULT_ADMIN_PASSWORD = "admin123456";

function addColumnIfMissing(db: DatabaseSync, table: string, column: string, ddl: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  }
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'USER',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      credits INTEGER NOT NULL DEFAULT 0,
      total_recharged INTEGER NOT NULL DEFAULT 0,
      total_consumed INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_channels (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      base_url TEXT NOT NULL,
      encrypted_api_key TEXT NOT NULL,
      chat_model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
      enabled INTEGER NOT NULL DEFAULT 1,
      priority INTEGER NOT NULL DEFAULT 10,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS model_pricings (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      model_id TEXT NOT NULL,
      price_standard INTEGER NOT NULL DEFAULT 10,
      price_hd INTEGER NOT NULL DEFAULT 20,
      price_ultra INTEGER NOT NULL DEFAULT 30,
      enabled INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 10,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (channel_id) REFERENCES api_channels(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      ref_id TEXT,
      remark TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_user_time
      ON transactions(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS generation_tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      model_pricing_id TEXT NOT NULL,
      model_id TEXT NOT NULL,
      industry TEXT NOT NULL,
      preset_name TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'standard',
      status TEXT NOT NULL,
      requested_count INTEGER NOT NULL,
      succeeded_count INTEGER NOT NULL DEFAULT 0,
      total_charged INTEGER NOT NULL,
      refunded_amount INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS image_assets (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      raw_prompt TEXT NOT NULL,
      compiled_prompt TEXT NOT NULL,
      revised_prompt TEXT,
      negative_prompt TEXT,
      industry TEXT NOT NULL,
      preset_id TEXT NOT NULL,
      preset_name TEXT NOT NULL,
      aspect_ratio TEXT NOT NULL,
      resolved_size TEXT NOT NULL,
      quality TEXT NOT NULL,
      style_id TEXT NOT NULL,
      model_id TEXT NOT NULL,
      field_values_json TEXT NOT NULL DEFAULT '{}',
      mode TEXT NOT NULL DEFAULT 'standard',
      layout_regions_json TEXT,
      favorite INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_assets_user_time
      ON image_assets(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS recharge_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      amount_fen INTEGER NOT NULL,
      credits INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      trade_no TEXT,
      created_at INTEGER NOT NULL,
      paid_at INTEGER,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS industry_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'sparkles',
      enabled INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 10,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS material_collections (
      id TEXT PRIMARY KEY,
      industry TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      default_aspect_ratio TEXT NOT NULL DEFAULT '3:4',
      default_style_id TEXT NOT NULL DEFAULT 'editorial-lifestyle',
      prompt_hint TEXT NOT NULL DEFAULT '',
      style_summary_zh TEXT NOT NULL DEFAULT '',
      style_dna_en TEXT NOT NULL DEFAULT '',
      use_native_reference INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_distilled_at INTEGER,
      distilled_count INTEGER NOT NULL DEFAULT 0,
      fields_json TEXT NOT NULL DEFAULT '',
      prompt_template TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 10,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS material_items (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (collection_id) REFERENCES material_collections(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_material_items_col
      ON material_items(collection_id, is_primary DESC, created_at DESC);

    CREATE TABLE IF NOT EXISTS layout_presets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      industry TEXT NOT NULL DEFAULT '',
      aspect_ratio TEXT NOT NULL DEFAULT '3:4',
      scene_hint TEXT NOT NULL DEFAULT '',
      regions_json TEXT NOT NULL DEFAULT '[]',
      enabled INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 10,
      created_at INTEGER NOT NULL
    );
  `);

  // Safe incremental column migrations for existing material_collections table
  const colInfo = db.prepare("PRAGMA table_info(material_collections)").all() as Array<{
    name: string;
  }>;
  const colNames = new Set(colInfo.map((c) => c.name));
  if (!colNames.has("fields_json")) {
    db.exec("ALTER TABLE material_collections ADD COLUMN fields_json TEXT NOT NULL DEFAULT ''");
  }
  if (!colNames.has("prompt_template")) {
    db.exec("ALTER TABLE material_collections ADD COLUMN prompt_template TEXT NOT NULL DEFAULT ''");
  }
  if (!colNames.has("sort_order")) {
    db.exec("ALTER TABLE material_collections ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 10");
  }

  // Safe incremental column migrations for generation_tasks (async multi-task metadata)
  const taskCols = db.prepare("PRAGMA table_info(generation_tasks)").all() as Array<{
    name: string;
  }>;
  const taskColNames = new Set(taskCols.map((c) => c.name));
  if (!taskColNames.has("model_display_name")) {
    db.exec("ALTER TABLE generation_tasks ADD COLUMN model_display_name TEXT NOT NULL DEFAULT ''");
  }
  if (!taskColNames.has("aspect_ratio")) {
    db.exec("ALTER TABLE generation_tasks ADD COLUMN aspect_ratio TEXT NOT NULL DEFAULT '1:1'");
  }
  if (!taskColNames.has("quality")) {
    db.exec("ALTER TABLE generation_tasks ADD COLUMN quality TEXT NOT NULL DEFAULT 'hd'");
  }
  if (!taskColNames.has("raw_prompt")) {
    db.exec("ALTER TABLE generation_tasks ADD COLUMN raw_prompt TEXT NOT NULL DEFAULT ''");
  }
  if (!taskColNames.has("error_message")) {
    db.exec("ALTER TABLE generation_tasks ADD COLUMN error_message TEXT");
  }
  if (!taskColNames.has("finished_at")) {
    db.exec("ALTER TABLE generation_tasks ADD COLUMN finished_at INTEGER");
  }

  // ---- v6 migrations: soft-deleted categories, model param config, forced password change, user presets ----
  addColumnIfMissing(db, "users", "must_change_password", "INTEGER NOT NULL DEFAULT 0");
  addColumnIfMissing(db, "industry_categories", "deleted_at", "INTEGER");
  addColumnIfMissing(db, "model_pricings", "param_config_json", "TEXT NOT NULL DEFAULT ''");

  db.exec(`
    CREATE TABLE IF NOT EXISTS user_presets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      scene_id TEXT NOT NULL,
      name TEXT NOT NULL,
      field_values_json TEXT NOT NULL DEFAULT '{}',
      params_json TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_user_presets_user ON user_presets(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tasks_status_time ON generation_tasks(status, created_at);
  `);

  // ---- v7: visual styles in DB, per-category parameter config ----
  addColumnIfMissing(db, "industry_categories", "config_json", "TEXT NOT NULL DEFAULT ''");
  db.exec(`
    CREATE TABLE IF NOT EXISTS style_presets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      prompt_suffix TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 10,
      created_at INTEGER NOT NULL
    );
  `);
  const stylesSeeded = db
    .prepare("SELECT value FROM system_settings WHERE key = 'seeded_style_presets_v1'")
    .get() as { value: string } | undefined;
  if (!stylesSeeded) {
    const insertStyle = db.prepare(
      `INSERT OR IGNORE INTO style_presets (id, name, description, prompt_suffix, enabled, sort_order, created_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`
    );
    const now = Date.now();
    STYLE_PRESETS.forEach((st, idx) => {
      // "none" always sorts last
      insertStyle.run(st.id, st.name, st.description, st.promptSuffix, st.id === "none" ? 999 : 10 + idx * 10, now + idx);
    });
    db.prepare(
      "INSERT OR REPLACE INTO system_settings (key, value) VALUES ('seeded_style_presets_v1', 'true')"
    ).run();
  }

  // ---- v8: subject image (商品/人物主体图) ----
  // subject_mode: 'none' | 'optional' | 'required'
  addColumnIfMissing(db, "material_collections", "subject_mode", "TEXT NOT NULL DEFAULT 'none'");
  addColumnIfMissing(db, "material_collections", "subject_prompt", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "generation_tasks", "subject_upload_id", "TEXT");
  addColumnIfMissing(db, "image_assets", "subject_upload_id", "TEXT");
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_uploads (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      byte_size INTEGER NOT NULL DEFAULT 0,
      label TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_user_uploads_user ON user_uploads(user_id, created_at DESC);
  `);
  // E-commerce scenes are where a real product photo matters most: make it optional there by default
  const subjectSeeded = db
    .prepare("SELECT value FROM system_settings WHERE key = 'seeded_subject_modes_v1'")
    .get() as { value: string } | undefined;
  if (!subjectSeeded) {
    db.prepare(
      "UPDATE material_collections SET subject_mode = 'optional' WHERE id IN ('ecom-hero-scene', 'ecom-packshot')"
    ).run();
    db.prepare(
      "INSERT OR REPLACE INTO system_settings (key, value) VALUES ('seeded_subject_modes_v1', 'true')"
    ).run();
  }

  // Admin accounts still using the well-known default password must change it on next login
  const pwChecked = db
    .prepare("SELECT value FROM system_settings WHERE key = 'checked_default_admin_pw_v1'")
    .get() as { value: string } | undefined;
  if (!pwChecked) {
    const admins = db
      .prepare("SELECT id, password_hash FROM users WHERE role = 'ADMIN'")
      .all() as Array<{ id: string; password_hash: string }>;
    for (const a of admins) {
      if (bcrypt.compareSync(DEFAULT_ADMIN_PASSWORD, a.password_hash)) {
        db.prepare("UPDATE users SET must_change_password = 1 WHERE id = ?").run(a.id);
      }
    }
    db.prepare(
      "INSERT OR REPLACE INTO system_settings (key, value) VALUES ('checked_default_admin_pw_v1', 'true')"
    ).run();
  }

  // Seed default dynamic industry categories once
  const catSeeded = db
    .prepare("SELECT value FROM system_settings WHERE key = 'seeded_categories_v1'")
    .get() as { value: string } | undefined;

  if (!catSeeded) {
    const initialCategories = [
      {
        id: "ecommerce",
        name: "电商视觉",
        shortName: "电商",
        description: "商品主图、棚拍白底图、大促 Banner 背景",
        icon: "shopping-bag",
        sortOrder: 10,
      },
      {
        id: "social",
        name: "自媒体运营",
        shortName: "自媒体",
        description: "小红书封面、公众号头图、视频缩略图",
        icon: "trending-up",
        sortOrder: 20,
      },
      {
        id: "ui-brand",
        name: "UI 与品牌",
        shortName: "UI 品牌",
        description: "App 图标、Logo 灵感、3D 官网运营视觉",
        icon: "palette",
        sortOrder: 30,
      },
      {
        id: "travel",
        name: "旅游视觉",
        shortName: "旅游",
        description: "景区风光大片、精品民宿氛围、行程攻略图与在地体验",
        icon: "compass",
        sortOrder: 40,
      },
      {
        id: "freeform",
        name: "自由创作",
        shortName: "自由",
        description: "直接编写自定义提示词，不受模板约束",
        icon: "sparkles",
        sortOrder: 50,
      },
    ];
    const insertCat = db.prepare(
      `INSERT OR IGNORE INTO industry_categories (id, name, short_name, description, icon, enabled, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const now = Date.now();
    for (const c of initialCategories) {
      insertCat.run(c.id, c.name, c.shortName, c.description, c.icon, c.sortOrder, now);
    }
    db.prepare(
      "INSERT OR REPLACE INTO system_settings (key, value) VALUES ('seeded_categories_v1', 'true')"
    ).run();
  }

  // Seed initial built-in scenes into material_collections once (preserving all existing user collections!)
  const sceneSeeded = db
    .prepare("SELECT value FROM system_settings WHERE key = 'seeded_builtin_scenes_v1'")
    .get() as { value: string } | undefined;

  if (!sceneSeeded) {
    const insertScene = db.prepare(
      `INSERT OR IGNORE INTO material_collections
        (id, industry, name, description, default_aspect_ratio, default_style_id, prompt_hint,
         style_summary_zh, style_dna_en, use_native_reference, enabled, fields_json, prompt_template, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, '', '', '', 0, 1, ?, ?, ?, ?)`
    );
    const baseTime = Date.now() - 100000;
    BUILTIN_PRESETS.forEach((p, idx) => {
      insertScene.run(
        p.id,
        p.industry,
        p.name,
        p.description,
        p.defaultAspectRatio,
        p.defaultStyleId,
        JSON.stringify(p.fields),
        p.promptTemplate,
        20 + idx,
        baseTime + idx
      );
    });
    db.prepare(
      "INSERT OR REPLACE INTO system_settings (key, value) VALUES ('seeded_builtin_scenes_v1', 'true')"
    ).run();
  }

  // Seed initial layout presets once
  const layoutSeeded = db
    .prepare("SELECT value FROM system_settings WHERE key = 'seeded_layout_presets_v1'")
    .get() as { value: string } | undefined;

  if (!layoutSeeded) {
    const insertLayout = db.prepare(
      `INSERT OR IGNORE INTO layout_presets
        (id, name, industry, aspect_ratio, scene_hint, regions_json, enabled, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const now = Date.now();
    const defaultRatioById: Record<string, string> = {
      "travel-thirds": "3:4",
      "social-top-space": "3:4",
      "ecom-hero-stage": "1:1",
      "split-banner": "16:9",
    };
    LAYOUT_PRESETS.forEach((lp, idx) => {
      insertLayout.run(
        lp.id,
        lp.name,
        lp.industry || "",
        defaultRatioById[lp.id] || "3:4",
        lp.sceneHint,
        JSON.stringify(lp.regions),
        10 + idx * 10,
        now + idx
      );
    });
    db.prepare(
      "INSERT OR REPLACE INTO system_settings (key, value) VALUES ('seeded_layout_presets_v1', 'true')"
    ).run();
  }

  // ---- v9: unified industry scope (industry_ids_json: [] = universal, [id...] = specific industries) ----
  addColumnIfMissing(db, "material_collections", "industry_ids_json", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "style_presets", "industry_ids_json", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "layout_presets", "industry_ids_json", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, "model_pricings", "industry_ids_json", "TEXT NOT NULL DEFAULT ''");

  const scopeMigrated = db
    .prepare("SELECT value FROM system_settings WHERE key = 'migrated_industry_scope_v9'")
    .get() as { value: string } | undefined;

  if (!scopeMigrated) {
    // 1. Scenes: single industry -> [industry], empty -> []
    const sceneRows = db
      .prepare("SELECT id, industry, industry_ids_json FROM material_collections")
      .all() as Array<{ id: string; industry: string; industry_ids_json: string }>;
    const updScene = db.prepare("UPDATE material_collections SET industry_ids_json = ? WHERE id = ?");
    for (const s of sceneRows) {
      if (!s.industry_ids_json) {
        const ids = s.industry && s.industry.trim() ? [s.industry.trim()] : [];
        updScene.run(JSON.stringify(ids), s.id);
      }
    }

    // 2. Layouts: single industry -> [industry], empty -> [] (universal)
    const layoutRows = db
      .prepare("SELECT id, industry, industry_ids_json FROM layout_presets")
      .all() as Array<{ id: string; industry: string; industry_ids_json: string }>;
    const updLayout = db.prepare("UPDATE layout_presets SET industry_ids_json = ? WHERE id = ?");
    for (const l of layoutRows) {
      if (!l.industry_ids_json) {
        const ids = l.industry && l.industry.trim() ? [l.industry.trim()] : [];
        updLayout.run(JSON.stringify(ids), l.id);
      }
    }

    // 3. Reverse-migrate category allowedStyleIds / allowedModelIds onto style_presets & model_pricings
    const activeCats = db
      .prepare("SELECT id, config_json FROM industry_categories WHERE deleted_at IS NULL")
      .all() as Array<{ id: string; config_json: string }>;
    const catConfigs = activeCats.map((c) => {
      let parsed: { allowedStyleIds?: string[]; allowedModelIds?: string[] } = {};
      try {
        parsed = c.config_json ? JSON.parse(c.config_json) : {};
      } catch {
        parsed = {};
      }
      return {
        id: c.id,
        allowedStyleIds: Array.isArray(parsed.allowedStyleIds) ? parsed.allowedStyleIds : [],
        allowedModelIds: Array.isArray(parsed.allowedModelIds) ? parsed.allowedModelIds : [],
      };
    });

    const styleRows = db
      .prepare("SELECT id, industry_ids_json FROM style_presets")
      .all() as Array<{ id: string; industry_ids_json: string }>;
    const updStyle = db.prepare("UPDATE style_presets SET industry_ids_json = ? WHERE id = ?");
    const hasStyleRestrictions = catConfigs.some((c) => c.allowedStyleIds.length > 0);
    for (const st of styleRows) {
      if (!st.industry_ids_json) {
        if (st.id === "none" || !hasStyleRestrictions || catConfigs.length === 0) {
          updStyle.run("[]", st.id);
        } else {
          const allowed = catConfigs
            .filter((c) => c.allowedStyleIds.length === 0 || c.allowedStyleIds.includes(st.id))
            .map((c) => c.id);
          updStyle.run(
            JSON.stringify(allowed.length === catConfigs.length ? [] : allowed),
            st.id
          );
        }
      }
    }

    const modelRows = db
      .prepare("SELECT id, industry_ids_json FROM model_pricings")
      .all() as Array<{ id: string; industry_ids_json: string }>;
    const updModel = db.prepare("UPDATE model_pricings SET industry_ids_json = ? WHERE id = ?");
    const hasModelRestrictions = catConfigs.some((c) => c.allowedModelIds.length > 0);
    for (const m of modelRows) {
      if (!m.industry_ids_json) {
        if (!hasModelRestrictions || catConfigs.length === 0) {
          updModel.run("[]", m.id);
        } else {
          const allowed = catConfigs
            .filter((c) => c.allowedModelIds.length === 0 || c.allowedModelIds.includes(m.id))
            .map((c) => c.id);
          updModel.run(
            JSON.stringify(allowed.length === catConfigs.length ? [] : allowed),
            m.id
          );
        }
      }
    }

    db.prepare(
      "INSERT OR REPLACE INTO system_settings (key, value) VALUES ('migrated_industry_scope_v9', 'true')"
    ).run();
  }

  // Seed default system settings
  const defaults: Record<string, string> = {
    allow_register: "true",
    credits_per_yuan: "10",
    register_bonus_credits: "20",
    site_name: "PrismCraft Studio",
    recharge_notice:
      "当前开放管理员人工充值，请转账后联系管理员核销到账；支付宝/微信在线支付接口已预留。",
    task_timeout_seconds: "300",
    subject_extra_credits: "0",
  };

  const insertSetting = db.prepare(
    "INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)"
  );
  for (const [k, v] of Object.entries(defaults)) {
    insertSetting.run(k, v);
  }

  // Bootstrap default admin account on first startup
  const userCountRow = db.prepare("SELECT COUNT(*) as cnt FROM users").get() as {
    cnt: number;
  };
  if (userCountRow.cnt === 0) {
    const adminEmail = process.env.INIT_ADMIN_EMAIL || "admin@prismcraft.local";
    const adminPassword = process.env.INIT_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
    const mustChange = adminPassword === DEFAULT_ADMIN_PASSWORD ? 1 : 0;
    const hash = bcrypt.hashSync(adminPassword, 10);
    const id = `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const now = Date.now();
    db.prepare(
      `INSERT INTO users (id, username, email, password_hash, role, status, credits, total_recharged, total_consumed, must_change_password, created_at)
       VALUES (?, ?, ?, ?, 'ADMIN', 'ACTIVE', 10000, 10000, 0, ?, ?)`
    ).run(id, "超级管理员", adminEmail.toLowerCase(), hash, mustChange, now);
  }
}

export function getDb(): DatabaseSync {
  if (!global.__prismcraftSqlite) {
    if (!fs.existsSync(/*turbopackIgnore: true*/ DATA_DIR)) {
      fs.mkdirSync(/*turbopackIgnore: true*/ DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);
    global.__prismcraftSqlite = db;
    global.__prismcraftSchemaVersion = SCHEMA_VERSION;
  } else if (global.__prismcraftSchemaVersion !== SCHEMA_VERSION) {
    initSchema(global.__prismcraftSqlite);
    global.__prismcraftSchemaVersion = SCHEMA_VERSION;
  }
  return global.__prismcraftSqlite;
}

export function getSystemSettings(): Record<string, string> {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM system_settings").all() as Array<{
    key: string;
    value: string;
  }>;
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

export function setSystemSetting(key: string, value: string): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO system_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, value);
}

export function getTaskTimeoutMs(): number {
  const raw = parseInt(getSystemSettings().task_timeout_seconds || "300", 10);
  const seconds = Number.isFinite(raw) ? Math.min(Math.max(raw, 30), 1800) : 300;
  return seconds * 1000;
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;
}
