/**
 * Payment Provider Adapter Scaffold
 * Reserved for Alipay (支付宝当面付/电脑网站支付), WeChat Pay (微信Native支付), and Epay (易支付).
 * Plug in your merchant credentials in .env when ready for production online checkout.
 */

export type PaymentProviderId = "alipay" | "wechat" | "epay";

export interface CreatePaymentParams {
  orderId: string;
  amountFen: number; // e.g. 1000 = 10.00 RMB
  credits: number;
  subject: string;
  notifyUrl: string;
  returnUrl: string;
}

export interface CreatePaymentResult {
  configured: boolean;
  payUrl?: string;
  qrCode?: string;
  message: string;
}

export interface PaymentProviderAdapter {
  id: PaymentProviderId;
  displayName: string;
  isConfigured(): boolean;
  createOrder(params: CreatePaymentParams): Promise<CreatePaymentResult>;
}

export const PAYMENT_PROVIDERS: Record<PaymentProviderId, PaymentProviderAdapter> = {
  alipay: {
    id: "alipay",
    displayName: "支付宝",
    isConfigured() {
      return Boolean(process.env.ALIPAY_APP_ID && process.env.ALIPAY_PRIVATE_KEY);
    },
    async createOrder() {
      if (!this.isConfigured()) {
        return {
          configured: false,
          message:
            "支付宝在线支付尚未配置商户密钥（ALIPAY_APP_ID / ALIPAY_PRIVATE_KEY），当前请使用管理员人工充值。",
        };
      }
      // Production integration point: sign alipay.trade.page.pay or alipay.trade.precreate
      return {
        configured: true,
        message: "已预留支付宝统一下单钩子，配置证书后即可返回支付链接或二维码。",
      };
    },
  },
  wechat: {
    id: "wechat",
    displayName: "微信支付",
    isConfigured() {
      return Boolean(process.env.WECHAT_MCH_ID && process.env.WECHAT_API_V3_KEY);
    },
    async createOrder() {
      if (!this.isConfigured()) {
        return {
          configured: false,
          message:
            "微信支付尚未配置商户参数（WECHAT_MCH_ID / WECHAT_API_V3_KEY），当前请使用管理员人工充值。",
        };
      }
      return {
        configured: true,
        message: "已预留微信 Native 支付下单钩子。",
      };
    },
  },
  epay: {
    id: "epay",
    displayName: "聚合易支付",
    isConfigured() {
      return Boolean(process.env.EPAY_URL && process.env.EPAY_PID && process.env.EPAY_KEY);
    },
    async createOrder() {
      if (!this.isConfigured()) {
        return {
          configured: false,
          message: "易支付尚未配置（EPAY_URL / EPAY_PID / EPAY_KEY），当前请使用管理员人工充值。",
        };
      }
      return {
        configured: true,
        message: "已预留易支付跳转下单钩子。",
      };
    },
  },
};
