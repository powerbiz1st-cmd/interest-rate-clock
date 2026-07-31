import type { RateSeries } from "@/lib/fred/series";
import type { Direction } from "./direction";

export type CpiTrend = "up" | "down" | "flat";

/** SPEC.md 4.5절: 근원 CPI YoY의 6개월 전 대비 추세(방향)만 산출한다. */
export function computeCpiTrend(series: RateSeries, asOfDate: string): CpiTrend {
  const latest = series.valueAt(asOfDate);
  const sixMonthsAgo = series.valueAtMonthsAgo(6, asOfDate);
  const diff = latest - sixMonthsAgo;
  return diff > 0 ? "up" : diff < 0 ? "down" : "flat";
}

/**
 * SPEC.md 4.5절: 정책금리 방향과 CPI 추세가 서로 어긋날 때만 caution 문구를 생성한다.
 * 두 신호가 같은 방향(또는 보합 포함)이면 null.
 */
export function computeCautionFlag(direction: Direction, cpiTrend: CpiTrend): string | null {
  if (direction === "down" && cpiTrend === "up") {
    return "인플레이션 재점화 주의: 금리는 하락 중이나 근원물가는 상승 추세";
  }
  if (direction === "up" && cpiTrend === "down") {
    return "긴축 속도 조절 가능성: 금리는 상승 중이나 물가는 둔화 추세";
  }
  return null;
}
