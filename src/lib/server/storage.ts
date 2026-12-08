import fs from "fs";
import path from "path";

const UPLOADS_ROOT = path.join(process.cwd(), "data", "uploads");

export function saveImageBuffer(
  assetId: string,
  buffer: Buffer,
  mimeType: string,
  subFolder?: string
): string {
  const now = new Date();
  const monthDir =
    subFolder ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const targetDir = path.join(UPLOADS_ROOT, monthDir);

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const ext = mimeType.includes("jpeg") || mimeType.includes("jpg")
    ? "jpg"
    : mimeType.includes("webp")
      ? "webp"
      : "png";

  const relativePath = `${monthDir}/${assetId}.${ext}`;
  const fullPath = path.join(UPLOADS_ROOT, relativePath);
  fs.writeFileSync(fullPath, buffer);
  return relativePath;
}

export function readImageBuffer(relativePath: string): Buffer | null {
  const safePath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(UPLOADS_ROOT, safePath);
  if (!fullPath.startsWith(UPLOADS_ROOT) || !fs.existsSync(fullPath)) {
    return null;
  }
  return fs.readFileSync(fullPath);
}

export function deleteImageFile(relativePath: string): void {
  const safePath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(UPLOADS_ROOT, safePath);
  if (fullPath.startsWith(UPLOADS_ROOT) && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // ignore unlink errors
    }
  }
}
