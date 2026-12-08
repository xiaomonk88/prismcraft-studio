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
      `SELECT id, username, email, role, status, credits, total_recharged, total_consumed, created_at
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
    createdAt: row.created_at,
  };
}

export async function requireUser(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: string; status: number }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "请先登录账号", status: 401 };
  }
  if (user.status !== "ACTIVE") {
    return { error: "该账号已被禁用，请联系管理员", status: 403 };
  }
  return { user };
}

export async function requireAdmin(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: string; status: number }
> {
  const check = await requireUser();
  if (!check.user) return check;
  if (check.user.role !== "ADMIN") {
    return { error: "无管理员权限", status: 403 };
  }
  return { user: check.user };
}
