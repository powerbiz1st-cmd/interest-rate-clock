import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans_KR } from "next/font/google";
import "./globals.css";
import { Disclaimer } from "@/components/Disclaimer";
import { SideNav } from "@/components/SideNav";
import { THEME_KEY } from "@/lib/client/theme";

const plexKr = IBM_Plex_Sans_KR({
  variable: "--font-plex-kr",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
});

const description = "미국 연준과 한국은행 금리가 경기 사이클의 어디쯤 있는지, 코스톨라니 달걀이론으로 보여주는 금리시계";

export const metadata: Metadata = {
  // 공유 미리보기 이미지 주소를 절대 주소로 만들기 위한 기준 (정적 배포는 GitHub Pages 도메인)
  // 정적 배포는 https://<owner>.github.io/<repo>/ 아래에 놓이므로 경로까지 포함한다
  metadataBase: new URL(`${process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "http://localhost:3000"}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`),
  title: "금리시계",
  description,
  openGraph: {
    title: "금리시계",
    description,
    type: "website",
    locale: "ko_KR",
    siteName: "금리시계",
    images: [{ url: "og.png", width: 1200, height: 630, alt: "금리시계 — 연준·한국은행 금리 사이클" }],
  },
  twitter: { card: "summary_large_image", title: "금리시계", description, images: ["og.png"] },
  alternates: { types: { "application/rss+xml": "feed.xml" } },
};

// 첫 화면이 그려지기 전에 저장된 테마를 적용해 깜빡임을 막는다.
const themeScript = `try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="light")document.documentElement.dataset.theme="light"}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={`${plexKr.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <div className="app">
          <SideNav />
          <main className="main">
            {children}
            <Disclaimer />
          </main>
        </div>
      </body>
    </html>
  );
}
