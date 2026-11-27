import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AX 理发｜预约与店铺信息",
  description: "了解 AX 理发的店铺特色、营业时间与联系方式。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
