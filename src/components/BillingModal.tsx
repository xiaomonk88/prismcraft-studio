"use client";

import React, { useEffect, useState } from "react";
import {
  Coins,
  CreditCard,
  History,
  Info,
  Loader2,
  Wallet,
  X,
} from "lucide-react";
import type { ClientUser, PublicSettings } from "@/types/studio";

interface TransactionRow {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  remark: string | null;
  createdAt: number;
}

interface BillingModalProps {
  open: boolean;
  onClose: () => void;
  user: ClientUser | null;
  publicSettings: PublicSettings;
}

const QUICK_AMOUNTS = [10, 30, 50, 100];

const TXN_TYPE_LABEL: Record<string, { label: string; color: string }> = {
  RECHARGE: { label: "在线充值", color: "bg-emerald-50 text-emerald-700" },
  ADMIN_ADJUST: { label: "管理员调账", color: "bg-sky-50 text-sky-700" },
  BONUS: { label: "注册赠送", color: "bg-teal-50 text-teal-700" },
  CONSUME: { label: "生图扣费", color: "bg-slate-100 text-slate-600" },
  REFUND: { label: "失败退款", color: "bg-amber-50 text-amber-700" },
};

export function BillingModal({
  open,
  onClose,
  user,
  publicSettings,
}: BillingModalProps) {
  const [tab, setTab] = useState<"recharge" | "history">("recharge");
  const [amountYuan, setAmountYuan] = useState<number>(30);
  const [provider, setProvider] = useState<"alipay" | "wechat" | "epay">("alipay");
  const [submitting, setSubmitting] = useState(false);
  const [orderMessage, setOrderMessage] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [loadingTxn, setLoadingTxn] = useState(false);

  useEffect(() => {
    if (!open || !user || tab !== "history") return;
    setLoadingTxn(true);
    fetch("/api/account/transactions")
      .then((r) => r.json())
      .then((d) => setTransactions(d.transactions || []))
      .finally(() => setLoadingTxn(false));
  }, [open, user, tab]);

  if (!open || !user) return null;

  const calculatedCredits = Math.round(amountYuan * publicSettings.creditsPerYuan);

  const handleCreateOrder = async () => {
    setSubmitting(true);
    setOrderMessage(null);
    try {
      const res = await fetch("/api/payment/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, amountYuan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrderMessage(data.error || "下单失败");
      } else {
        setOrderMessage(
          `订单号 ${data.orderId}（¥${data.amountYuan} → ${data.credits} 积分）：${data.message}`
        );
      }
    } catch {
      setOrderMessage("请求支付接口失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-800">积分钱包与账单明细</h2>
              <p className="text-xs text-slate-500">
                当前兑换比例：¥1 = {publicSettings.creditsPerYuan} 积分
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-3 border-b border-slate-100 bg-[#f6fbfa] px-6 py-4">
          <div className="rounded-xl border border-teal-100 bg-white p-3">
            <div className="text-[11px] text-slate-500">当前可用积分</div>
            <div className="mt-1 flex items-baseline gap-1 font-mono text-xl font-bold text-teal-600">
              {user.credits}
              <span className="text-xs font-normal text-slate-400">积分</span>
            </div>
          </div>
          <div className="rounded-xl border border-teal-100 bg-white p-3">
            <div className="text-[11px] text-slate-500">累计入账</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-700">
              {user.totalRecharged}
            </div>
          </div>
          <div className="rounded-xl border border-teal-100 bg-white p-3">
            <div className="text-[11px] text-slate-500">累计消耗</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-700">
              {user.totalConsumed}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-100 px-6 pt-3">
          <button
            type="button"
            onClick={() => setTab("recharge")}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-xs font-semibold transition ${
              tab === "recharge"
                ? "border-teal-500 text-teal-700"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            积分充值
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-xs font-semibold transition ${
              tab === "history"
                ? "border-teal-500 text-teal-700"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            消费与充值明细
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === "recharge" ? (
            <div className="space-y-4">
              {publicSettings.rechargeNotice && (
                <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs leading-relaxed text-sky-900">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                  <div>
                    <div className="font-semibold text-sky-800">充值说明</div>
                    <p className="mt-0.5">{publicSettings.rechargeNotice}</p>
                    <p className="mt-1 text-[11px] text-sky-700">
                      你的账号邮箱：<span className="font-mono font-semibold">{user.email}</span>
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  选择充值金额（人民币）
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {QUICK_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAmountYuan(amt)}
                      className={`rounded-xl border p-3 text-center transition ${
                        amountYuan === amt
                          ? "border-teal-500 bg-teal-50 text-teal-800 shadow-xs"
                          : "border-slate-200 bg-[#f8fcfb] text-slate-700 hover:border-teal-200"
                      }`}
                    >
                      <div className="font-mono text-base font-bold">¥{amt}</div>
                      <div className="mt-0.5 text-[11px] text-teal-600">
                        {amt * publicSettings.creditsPerYuan} 积分
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    自定义金额（元）
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={amountYuan}
                    onChange={(e) => setAmountYuan(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-xl border border-slate-200 bg-[#f8fcfb] px-3 py-2 font-mono text-sm text-slate-800 outline-none focus:border-teal-400 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    支付方式（已预留接口）
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "alipay", label: "支付宝" },
                        { id: "wechat", label: "微信支付" },
                        { id: "epay", label: "易支付" },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setProvider(p.id)}
                        className={`rounded-xl border py-2 text-xs font-medium transition ${
                          provider === p.id
                            ? "border-sky-400 bg-sky-50 text-sky-700"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {orderMessage && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
                  {orderMessage}
                </div>
              )}

              <button
                type="button"
                onClick={handleCreateOrder}
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 py-3 text-sm font-semibold text-white shadow-md shadow-teal-500/20 transition hover:from-teal-600 hover:to-sky-600 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Coins className="h-4 w-4" />
                )}
                提交充值订单（¥{amountYuan} → {calculatedCredits} 积分）
              </button>
            </div>
          ) : (
            <div>
              {loadingTxn ? (
                <div className="flex items-center justify-center py-12 text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : transactions.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">暂无积分变动记录</div>
              ) : (
                <div className="space-y-2">
                  {transactions.map((t) => {
                    const meta = TXN_TYPE_LABEL[t.type] || {
                      label: t.type,
                      color: "bg-slate-100 text-slate-600",
                    };
                    return (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#f8fcfb] px-4 py-3 text-xs"
                      >
                        <div className="min-w-0 flex-1 pr-4">
                          <div className="flex items-center gap-2">
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${meta.color}`}>
                              {meta.label}
                            </span>
                            <span className="truncate font-medium text-slate-700">
                              {t.remark || "-"}
                            </span>
                          </div>
                          <div className="mt-1 text-[10px] text-slate-400">
                            {new Date(t.createdAt).toLocaleString("zh-CN")}
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div
                            className={`text-sm font-bold ${
                              t.amount >= 0 ? "text-emerald-600" : "text-slate-700"
                            }`}
                          >
                            {t.amount >= 0 ? `+${t.amount}` : t.amount}
                          </div>
                          <div className="text-[10px] text-slate-400">余额 {t.balanceAfter}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
