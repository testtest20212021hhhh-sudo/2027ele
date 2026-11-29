import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "2027 立委補選・開票即時監察通報與調度戰情系統",
  description:
    "民眾與監票志工一鍵通報開票所選務違規，監察小組即時調度致電選委會、留存推諉原話存證，一鍵生成正式舉報公文並匯出實測統計報表。",
  keywords: [
    "2027 補選",
    "立法委員補選",
    "開票監察",
    "選務違規通報",
    "投開票所",
    "中選會",
    "公民科技",
  ],
  openGraph: {
    title: "2027 立委補選・開票即時監察通報與調度戰情系統",
    description: "一鍵通報・即時調度・留下原話存證・一鍵生成舉報公文",
    locale: "zh_TW",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#14140f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const fontLink =
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@700;900&display=swap";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hant-TW">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href={fontLink} rel="stylesheet" />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
