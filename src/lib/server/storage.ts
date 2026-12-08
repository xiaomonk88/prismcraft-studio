import fs from "fs";
import path from "path";

const UPLOADS_ROOT = path.join(process.env.PRISMCRAFT_DATA_DIR || path.join(process.cwd(), "data"), "uploads");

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

  if (!fs.existsSync(/*turbopackIgnore: true*/ targetDir)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ targetDir, { recursive: true });
  }

  const ext = mimeType.includes("jpeg") || mimeType.includes("jpg")
    ? "jpg"
    : mimeType.includes("webp")
      ? "webp"
      : "png";

  const relativePath = `${monthDir}/${assetId}.${ext}`;
  const fullPath = path.join(UPLOADS_ROOT, relativePath);
  fs.writeFileSync(/*turbopackIgnore: true*/ fullPath, buffer);
  return relativePath;
}

export function readImageBuffer(relativePath: string): Buffer | null {
  const safePath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(UPLOADS_ROOT, safePath);
  if (!fullPath.startsWith(UPLOADS_ROOT) || !fs.existsSync(/*turbopackIgnore: true*/ fullPath)) {
    return null;
  }
  return fs.readFileSync(/*turbopackIgnore: true*/ fullPath);
}

export function deleteImageFile(relativePath: string): void {
  const safePath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(UPLOADS_ROOT, safePath);
  if (fullPath.startsWith(UPLOADS_ROOT) && fs.existsSync(/*turbopackIgnore: true*/ fullPath)) {
    try {
      fs.unlinkSync(/*turbopackIgnore: true*/ fullPath);
    } catch {
      // ignore unlink errors
    }
  }
}

const ALLOWED_IMAGE_MIME = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);

/**
 * Validate a base64 image data URL from the client. Checks the declared type, the decoded
 * size and the file's magic bytes so non-images can't be stored under an image extension.
 */
export function parseImageDataUrl(
  dataUrl: string,
  maxBytes: number
): { ok: true; buffer: Buffer; mimeType: string } | { ok: false; error: string } {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl || "");
  if (!match) return { ok: false, error: "图片格式无效" };
  const mimeType = match[1].toLowerCase();
  if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
    return { ok: false, error: "仅支持 PNG / JPG / WEBP 图片" };
  }
  // Rough pre-check before decoding (base64 is ~4/3 of the binary size)
  if (match[2].length * 0.75 > maxBytes * 1.05) {
    return { ok: false, error: `单张图片不能超过 ${Math.round(maxBytes / 1024 / 1024)}MB` };
  }
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > maxBytes) {
    return { ok: false, error: `单张图片不能超过 ${Math.round(maxBytes / 1024 / 1024)}MB` };
  }
  const isPng = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  if (!isPng && !isJpeg && !isWebp) {
    return { ok: false, error: "图片内容无效或已损坏" };
  }
  return { ok: true, buffer, mimeType: isPng ? "image/png" : isJpeg ? "image/jpeg" : "image/webp" };
}
