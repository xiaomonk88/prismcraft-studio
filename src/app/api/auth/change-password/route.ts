import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/sqlite";

export async function POST(request: NextRequest) {
  const auth = await requireUser({ allowPendingPasswordChange: true });
  if (!auth.user) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as { oldPassword?: string; newPassword?: string };
    const oldPassword = body.oldPassword || "";
    const newPassword = body.newPassword || "";

    if (newPassword.length < 8) {
      return NextResponse.json({ error: "新密码长度不能少于 8 位" }, { status: 400 });
    }
    if (newPassword === oldPassword) {
      return NextResponse.json({ error: "新密码不能与原密码相同" }, { status: 400 });
    }

    const db = getDb();
    const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(auth.user.id) as
      | { password_hash: string }
      | undefined;
    if (!row || !(await bcrypt.compare(oldPassword, row.password_hash))) {
      return NextResponse.json({ error: "原密码不正确" }, { status: 400 });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?").run(
      hash,
      auth.user.id
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "修改密码失败" },
      { status: 500 }
    );
  }
}
