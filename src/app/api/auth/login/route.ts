import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/server/sqlite";
import {
  clearLoginFailures,
  getClientIp,
  loginLockedMinutes,
  recordLoginFailure,
  setSessionCookie,
  signSessionToken,
} from "@/lib/server/auth";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };
    const email = body.email?.trim().toLowerCase() || "";
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json({ error: "请输入邮箱和密码" }, { status: 400 });
    }

    const ip = getClientIp(request.headers);
    const keys = [`email:${email}`, ...(ip ? [`ip:${ip}`] : [])];
    const lockedMin = Math.max(...keys.map(loginLockedMinutes));
    if (lockedMin > 0) {
      return NextResponse.json(
        { error: `登录失败次数过多，请 ${lockedMin} 分钟后再试` },
        { status: 429 }
      );
    }

    const db = getDb();
    const row = db
      .prepare(
        `SELECT id, username, email, password_hash, role, status, credits, total_recharged, total_consumed,
                must_change_password, created_at
         FROM users WHERE email = ?`
      )
      .get(email) as
      | {
          id: string;
          username: string;
          email: string;
          password_hash: string;
          role: "USER" | "ADMIN";
          status: "ACTIVE" | "BANNED";
          credits: number;
          total_recharged: number;
          total_consumed: number;
          must_change_password: number;
          created_at: number;
        }
      | undefined;

    if (!row) {
      keys.forEach(recordLoginFailure);
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    if (row.status !== "ACTIVE") {
      return NextResponse.json({ error: "该账号已被管理员禁用" }, { status: 403 });
    }

    const ok = await bcrypt.compare(password, row.password_hash);
    if (!ok) {
      keys.forEach(recordLoginFailure);
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }
    clearLoginFailures(keys[0]);

    const token = await signSessionToken(row.id, row.role);
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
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
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "登录失败" },
      { status: 500 }
    );
  }
}
