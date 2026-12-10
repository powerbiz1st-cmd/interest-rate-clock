import type { RateSeries } from "@/lib/fred/series";

/** 월 단위 계산 도우미 (YYYY-MM) */

export function enumerateMonths(start: string, endInclusive: string): string[] {
  const out: string[] = [];
  let [y, m] = start.split("-").map(Number);
  const [ey, em] = endInclusive.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** 그 달의 평균값 (관측치가 없으면 직전 값) */
export function monthlyAverage(series: RateSeries, month: string): number {
  const next = addMonths(month, 1);
  const vals = series.valuesInRange(`${month}-01`, `${next}-01`);
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

/** 그 달 마지막 관측값 (월말 종가) */
export function monthEnd(series: RateSeries, month: string): number {
  const next = addMonths(month, 1);
  const all = series.all;
  let v: number | null = null;
  for (const p of all) {
    if (p.date >= `${next}-01`) break;
    v = p.value;
  }
  if (v === null) throw new Error(`${month} 이전 데이터가 없습니다.`);
  return v;
}

/** 시리즈가 처음 값을 갖는 달 */
export const firstMonth = (series: RateSeries) => series.all[0]?.date.slice(0, 7) ?? "9999-12";
export const lastMonth = (series: RateSeries) => series.latest().date.slice(0, 7);
