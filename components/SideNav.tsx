"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Icon, type IconName } from "./icons";
import { THEME_KEY } from "@/lib/client/theme";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "금리시계", icon: "clock" },
  { href: "/detail", label: "상세", icon: "detail" },
  { href: "/korea", label: "한국", icon: "globe" },
  { href: "/chart", label: "차트", icon: "chart" },
  { href: "/settings", label: "설정", icon: "settings" },
];

type Theme = "dark" | "light";
const themeListeners = new Set<() => void>();
const subscribeTheme = (l: () => void) => {
  themeListeners.add(l);
  return () => {
    themeListeners.delete(l);
  };
};
const readTheme = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
const serverTheme = (): Theme => "dark";

/**
 * auto-writer와 같은 왼쪽 글래스 사이드바. 1100px 아래에서는 아이콘만,
 * 720px 아래(모바일)에서는 상단 바로 바뀐다. 하단에 다크/라이트 테마 전환.
 */
export function SideNav() {
  const pathname = usePathname();
  const theme = useSyncExternalStore(subscribeTheme, readTheme, serverTheme);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    if (next === "light") document.documentElement.dataset.theme = "light";
    else delete document.documentElement.dataset.theme;
    localStorage.setItem(THEME_KEY, next);
    themeListeners.forEach((l) => l());
  };

  return (
    <aside className="side">
      <div className="side-in">
        <Link href="/" className="brand" aria-label="금리시계 홈">
          <span className="logo-mark">
            <Icon name="clock" size={18} />
          </span>
          <span>금리시계</span>
        </Link>
        <nav className="nav" aria-label="주 메뉴">
          {TABS.map((tab) => {
            // 정적 배포는 주소 끝에 "/"가 붙으므로(trailingSlash) 떼고 비교
            const active = (pathname.replace(/\/$/, "") || "/") === tab.href;
            return (
              <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className={active ? "on" : undefined} title={tab.label}>
                <span className="ic">
                  <Icon name={tab.icon} />
                </span>
                <span className="lb">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="side-foot">
          <button type="button" onClick={toggleTheme} title="테마 전환" aria-label={theme === "dark" ? "라이트 테마로 전환" : "다크 테마로 전환"}>
            <span className="ic">
              <Icon name={theme === "dark" ? "sun" : "moon"} />
            </span>
            <span className="lb">{theme === "dark" ? "라이트 테마" : "다크 테마"}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
