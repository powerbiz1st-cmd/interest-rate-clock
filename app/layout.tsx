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

export const metadata: Metadata = {
  title: "금리시계",
  description: "코스톨라니 달걀이론 기반 미국 연준 정책금리 시각화",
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
