import { parseCategoryConfig, type CategoryConfig } from "@/lib/category-config";
import { getDb } from "./sqlite";

/**
 * Remove a deleted style/model id from every category's allow-list and defaults, so a
 * category never ends up restricted to items that no longer exist.
 */
export function purgeFromCategoryConfigs(kind: "style" | "model", id: string): void {
  const db = getDb();
  const rows = db
    .prepare("SELECT id, config_json FROM industry_categories WHERE config_json != ''")
    .all() as Array<{ id: string; config_json: string }>;
  const update = db.prepare("UPDATE industry_categories SET config_json = ? WHERE id = ?");

  for (const row of rows) {
    const cfg: CategoryConfig = parseCategoryConfig(row.config_json);
    let changed = false;
    if (kind === "style") {
      if (cfg.allowedStyleIds.includes(id)) {
        cfg.allowedStyleIds = cfg.allowedStyleIds.filter((x) => x !== id);
        changed = true;
      }
      if (cfg.defaultStyleId === id) {
        cfg.defaultStyleId = "";
        changed = true;
      }
    } else {
      if (cfg.allowedModelIds.includes(id)) {
        cfg.allowedModelIds = cfg.allowedModelIds.filter((x) => x !== id);
        changed = true;
      }
      if (cfg.defaultModelId === id) {
        cfg.defaultModelId = "";
        changed = true;
      }
    }
    if (changed) update.run(JSON.stringify(cfg), row.id);
  }
}
