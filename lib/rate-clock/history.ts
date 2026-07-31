import type { RateSeries } from "@/lib/fred/series";
import type { RatePoint } from "@/lib/fred/types";
import type { CompletedCycle, IncompleteCycle, UsrecPoint } from "./types";
import { extractRecessionPeriods, type RecessionPeriod } from "./recessionPeriods";

export type HistoryRange = "cycle" | "10y" | "all";

export interface HistoryResponse {
  range: HistoryRange;
  policyRate: RatePoint[];
  cpi: RatePoint[];
  recessionPeriods: RecessionPeriod[];
}

export interface HistoryInputs {
  dff: RateSeries;
  cpi: RateSeries;
  usrec: UsrecPoint[];
  completedCycles: CompletedCycle[];
  incompleteCycle: IncompleteCycle | null;
  asOfDate: string;
}

/**
 * SPEC.md 5.3/7절: 차트용 시계열을 range별로 구성한다.
 * - "cycle": 현재(미완결) 사이클의 peak 이후만
 * - "10y": 최근 10년
 * - "all": 전체 기간을 주별 평균으로 다운샘플링(5.3/10.5절, 클라이언트 성능 확보)
 */
export function buildHistoryResponse(range: HistoryRange, inputs: HistoryInputs): HistoryResponse {
  const { dff, cpi, usrec, completedCycles, incompleteCycle, asOfDate } = inputs;

  const cutoffDate = resolveCutoffDate(range, asOfDate, completedCycles, incompleteCycle);

  const policyRatePoints = dff.all.filter((p) => p.date >= cutoffDate);
  const cpiPoints = cpi.all.filter((p) => p.date >= cutoffDate);
  const recessionPeriods = extractRecessionPeriods(usrec).filter(
    (period) => `${period.end}-01` >= cutoffDate,
  );

  const policyRate = range === "all" ? downsampleWeekly(policyRatePoints) : policyRatePoints;
  const cpiSeries = range === "all" ? downsampleWeekly(cpiPoints) : cpiPoints;

  return { range, policyRate, cpi: cpiSeries, recessionPeriods };
}

function resolveCutoffDate(
  range: HistoryRange,
  asOfDate: string,
  completedCycles: CompletedCycle[],
  incompleteCycle: IncompleteCycle | null,
): string {
  if (range === "all") return "0000-01-01";

  if (range === "10y") {
    const [y, m, d] = asOfDate.split("-").map(Number);
    const date = new Date(Date.UTC(y - 10, m - 1, d));
    return date.toISOString().slice(0, 10);
  }

  // range === "cycle": 현재 미완결 사이클의 peak, 없으면 가장 최근 완결 사이클의 peak
  const peakYearMonth = incompleteCycle?.peak ?? completedCycles[completedCycles.length - 1]?.peak;
  return peakYearMonth ? `${peakYearMonth}-01` : "0000-01-01";
}

/** 같은 ISO 주(월요일 시작)에 속한 값들을 평균 내어 다운샘플링한다. */
function downsampleWeekly(points: RatePoint[]): RatePoint[] {
  const buckets = new Map<string, number[]>();

  for (const point of points) {
    const weekKey = isoWeekStart(point.date);
    const bucket = buckets.get(weekKey) ?? [];
    bucket.push(point.value);
    buckets.set(weekKey, bucket);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, values]) => ({
      date,
      value: Number((values.reduce((sum, v) => sum + v, 0) / values.length).toFixed(4)),
    }));
}

function isoWeekStart(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  const day = date.getUTCDay() || 7; // 일요일(0) -> 7
  if (day !== 1) {
    date.setUTCDate(date.getUTCDate() - (day - 1));
  }
  return date.toISOString().slice(0, 10);
}
