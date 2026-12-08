import Dexie, { type Table } from "dexie";
import type { GeneratedImageRecord, IndustryPreset } from "@/types/studio";

class ImageStudioDB extends Dexie {
  images!: Table<GeneratedImageRecord, string>;
  customPresets!: Table<IndustryPreset, string>;

  constructor() {
    super("AIImageStudioDB");
    this.version(1).stores({
      images: "id, batchId, industry, favorite, createdAt",
      customPresets: "id, industry, name",
    });
  }
}

export const db = new ImageStudioDB();
