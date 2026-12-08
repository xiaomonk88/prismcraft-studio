import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getJwtSecretBytes } from "./crypto";
import { getDb } from "./sqlite";

export const AUTH_COOKIE_NAME = "prismcraft_session";

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "BANNED";
  credits: number;
  totalRecharged: number;
  totalConsumed: number;
  mustChangePassword: boolean;
  createdAt: number;
}

export async function signSessionToken(userId: string, role: string): Promise<string> {
  return new SignJWT({ sub: userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(getJwtSecretBytes());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string; role: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes());
    if (!payload.sub) return null;
    return { userId: String(payload.sub), role: String(payload.role || "USER") };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.FORCE_HTTPS === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;

  const verified = await verifySessionToken(token);
  if (!verified) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, username, email, role, status, credits, total_recharged, total_consumed, must_change_password, created_at
       FROM users WHERE id = ?`
    )
    .get(verified.userId) as
    | {
        id: string;
        username: string;
        email: string;
        role: "USER" | "ADMIN";
        status: "ACTIVE" | "BANNED";
        credits: number;
        total_recharged: number;
        total_consumed: number;
        must_change_password: number;
        created_at: number;
      }
    | undefined;

  if (!row || row.status !== "ACTIVE") return null;

  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    status: row.status,
    credits: row.credits,
    totalRecharged: row.total_recharged,
    totalConsumed: row.total_consumed,
    mustChangePassword: row.must_change_password === 1,
    createdAt: row.created_at,
  };
}

type AuthResult =
  | { user: SessionUser; error?: never; status?: never; code?: never }
  | { user?: never; error: string; status: number; code?: string };

/**
 * @param opts.allowPendingPasswordChange  let users who must change their password through
 *        (only the change-password endpoint should set this).
 */
export async function requireUser(opts?: { allowPendingPasswordChange?: boolean }): Promise<AuthResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "请先登录账号", status: 401 };
  }
  if (user.status !== "ACTIVE") {
    return { error: "该账号已被禁用，请联系管理员", status: 403 };
  }
  if (user.mustChangePassword && !opts?.allowPendingPasswordChange) {
    return { error: "为了账号安全，请先修改初始密码", status: 403, code: "MUST_CHANGE_PASSWORD" };
  }
  return { user };
}

export async function requireAdmin(): Promise<AuthResult> {
  const check = await requireUser();
  if (!check.user) return check;
  if (check.user.role !== "ADMIN") {
    return { error: "无管理员权限", status: 403 };
  }
  return { user: check.user };
}

// ---- Login brute-force protection (in-memory, per process) ----
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 8;
/** Per-IP limit is looser: many users can share one office/NAT address. */
const LOGIN_MAX_FAILURES_PER_IP = 30;

declare global {
  var __prismcraftLoginFailures: Map<string, { count: number; firstAt: number }> | undefined;
}

function failureMap() {
  if (!global.__prismcraftLoginFailures) global.__prismcraftLoginFailures = new Map();
  return global.__prismcraftLoginFailures;
}

/**
 * Client IP from proxy headers, or null when unknown (no reverse proxy). Without a proxy every
 * request would look like the same client, so IP-based limits must be skipped in that case.
 * Only trust these headers when the app is deployed behind a proxy that sets them.
 */
export function getClientIp(headers: Headers): string | null {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    null
  );
}

/** Returns remaining lock minutes if this key is locked, otherwise 0. */
export function loginLockedMinutes(key: string): number {
  const entry = failureMap().get(key);
  if (!entry) return 0;
  const elapsed = Date.now() - entry.firstAt;
  if (elapsed > LOGIN_WINDOW_MS) {
    failureMap().delete(key);
    return 0;
  }
  const limit = key.startsWith("ip:") ? LOGIN_MAX_FAILURES_PER_IP : LOGIN_MAX_FAILURES;
  return entry.count >= limit ? Math.ceil((LOGIN_WINDOW_MS - elapsed) / 60000) : 0;
}

export function recordLoginFailure(key: string): void {
  const map = failureMap();
  const entry = map.get(key);
  if (!entry || Date.now() - entry.firstAt > LOGIN_WINDOW_MS) {
    map.set(key, { count: 1, firstAt: Date.now() });
  } else {
    entry.count++;
  }
  if (map.size > 5000) {
    for (const [k, v] of map) {
      if (Date.now() - v.firstAt > LOGIN_WINDOW_MS) map.delete(k);
    }
  }
}

export function clearLoginFailures(key: string): void {
  failureMap().delete(key);
}
