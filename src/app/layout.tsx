import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PrismCraft Studio · 多行业 AI 图像生成工坊",
  description:
    "自定义接入 OpenAI 兼容 API Token，支持电商视觉、自媒体运营、UI 品牌等多行业模板与多图批量生成。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#f3f9f8] text-slate-800 selection:bg-teal-200/70 selection:text-teal-900">
        {children}
      </body>
    </html>
  );
}
