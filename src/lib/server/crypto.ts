import crypto from "crypto";
import fs from "fs";
import path from "path";

// Override with PRISMCRAFT_DATA_DIR to keep the database/uploads outside the app directory
const DATA_DIR = process.env.PRISMCRAFT_DATA_DIR || path.join(process.cwd(), "data");
const SECRET_FILE = path.join(DATA_DIR, ".app_secret");

function getSecretKey(): Buffer {
  const envSecret = process.env.APP_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash("sha256").update(envSecret).digest();
  }

  if (!fs.existsSync(/*turbopackIgnore: true*/ DATA_DIR)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ DATA_DIR, { recursive: true });
  }

  let fileSecret = "";
  if (fs.existsSync(/*turbopackIgnore: true*/ SECRET_FILE)) {
    fileSecret = fs.readFileSync(/*turbopackIgnore: true*/ SECRET_FILE, "utf-8").trim();
  }
  if (!fileSecret) {
    fileSecret = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(/*turbopackIgnore: true*/ SECRET_FILE, fileSecret, { encoding: "utf-8", mode: 0o600 });
  }

  return crypto.createHash("sha256").update(fileSecret).digest();
}

/**
 * Session-signing key, derived from the app secret with a different label than the
 * encryption key so the two are never the same bytes.
 */
export function getJwtSecretBytes(): Uint8Array {
  return new Uint8Array(
    crypto.createHmac("sha256", getSecretKey()).update("prismcraft-session-jwt-v2").digest()
  );
}

export function encryptSecret(plainText: string): string {
  const key = getSecretKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(cipherText: string): string {
  const parts = cipherText.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted secret format");
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getSecretKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function maskSecret(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 10) return "••••••••";
  return `${trimmed.slice(0, 6)}••••••${trimmed.slice(-4)}`;
}
