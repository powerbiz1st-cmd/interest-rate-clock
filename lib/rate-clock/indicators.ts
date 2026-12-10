import type { RateSeries } from "@/lib/fred/series";
import { addMonths, enumerateMonths, lastMonth, monthlyAverage } from "./monthly";

/**
 * 금리시계 구간 판단을 뒷받침하는 보조 지표 (모두 FRED).
 *  - 장단기 금리차 T10Y2Y: 10년−2년 국채금리. 마이너스(역전)는 침체 선행 신호로 알려져 있고,
 *    역전이 풀리며 다시 벌어질 때(재가팔라짐)가 실제 침체·인하기와 겹치는 경우가 많았다.
 *  - 실업률 UNRATE + 삼(Sahm) 규칙: 3개월 평균 실업률이 직전 12개월 최저보다 0.5%p 이상 오르면 침체 초입 신호.
 *  - M2 통화량 전년 대비 증가율: 유동성이 풀리는지(회복·호황) 조이는지(긴축).
 */

export interface IndicatorSeries {
  t10y2y: RateSeries;
  unrate: RateSeries;
  m2: RateSeries;
}

export interface IndicatorPoint {
  date: string; // YYYY-MM
  value: number;
}

export interface Indicators {
  spread: { date: string; value: number; yearAgo: number; minLast24m: number; inverted: boolean; series: IndicatorPoint[] };
  unemployment: { date: string; value: number; yearLow: number; sahm: number; triggered: boolean; series: IndicatorPoint[] };
  m2: { date: string; yoy: number; yoyYearAgo: number; series: IndicatorPoint[] };
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function computeIndicators(s: IndicatorSeries, years = 10): Indicators {
  // 금리차
  const sEnd = lastMonth(s.t10y2y);
  const sMonths = enumerateMonths(addMonths(sEnd, -12 * years), sEnd);
  const spreadSeries = sMonths.map((m) => ({ date: m, value: r2(monthlyAverage(s.t10y2y, m)) }));
  const latestSpread = s.t10y2y.latest();
  const last24 = spreadSeries.slice(-24).map((p) => p.value);

  // 실업률 (월별)
  const uEnd = lastMonth(s.unrate);
  const uMonths = enumerateMonths(addMonths(uEnd, -12 * years), uEnd);
  const uSeries = uMonths.map((m) => ({ date: m, value: monthlyAverage(s.unrate, m) }));
  const avg3 = (i: number) => (uSeries[i].value + uSeries[i - 1].value + uSeries[i - 2].value) / 3;
  const n = uSeries.length - 1;
  const prior = Array.from({ length: 12 }, (_, k) => avg3(n - 1 - k));
  const sahm = avg3(n) - Math.min(...prior);

  // M2 전년 대비
  const mEnd = lastMonth(s.m2);
  const mMonths = enumerateMonths(addMonths(mEnd, -12 * years), mEnd);
  const yoy = (m: string) => (monthlyAverage(s.m2, m) / monthlyAverage(s.m2, addMonths(m, -12)) - 1) * 100;
  const m2Series = mMonths.map((m) => ({ date: m, value: r2(yoy(m)) }));

  return {
    spread: {
      date: latestSpread.date,
      value: latestSpread.value,
      yearAgo: spreadSeries.at(-13)?.value ?? latestSpread.value,
      minLast24m: Math.min(...last24),
      inverted: latestSpread.value < 0,
      series: spreadSeries,
    },
    unemployment: {
      date: uEnd,
      value: uSeries[n].value,
      yearLow: Math.min(...uSeries.slice(-12).map((p) => p.value)),
      sahm: r2(sahm),
      triggered: sahm >= 0.5,
      series: uSeries.map((p) => ({ date: p.date, value: r2(p.value) })),
    },
    m2: { date: mEnd, yoy: r2(yoy(mEnd)), yoyYearAgo: r2(yoy(addMonths(mEnd, -12))), series: m2Series },
  };
}
