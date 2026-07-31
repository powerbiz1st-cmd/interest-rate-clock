import type { RateSeries } from "@/lib/fred/series";
import { lastNCycles } from "./cycles";
import type { CompletedCycle, IncompleteCycle } from "./types";

export interface LevelScoreResult {
  levelScore: number;
  rangeMin: number;
  rangeMax: number;
  /** final_range_max === final_range_min으로 0 나누기가 발생해 50으로 고정된 경우 true. */
  rangeCollapsed: boolean;
}

/**
 * SPEC.md 4.2절: 완결 사이클의 "peak ~ 다음 peak"(확장기+수축기 전체) 구간에서
 * 정책금리 최고/최저값을 산출한다. 가장 최근 완결 사이클은 다음 peak이 아직 없으므로
 * peak~trough 구간만 사용한다 (그 이후 구간은 미완결 사이클 로직이 별도로 반영).
 *
 * 이 구간 정의는 SPEC.md에 명시돼 있지 않아 사용자 확인을 거쳐 확정했다
 * (PROGRESS.md 가정 및 결정 로그 참조).
 */
export function getRateMinMax(series: RateSeries, cycles: CompletedCycle[]): { min: number; max: number } {
  if (cycles.length === 0) {
    throw new Error("완결 사이클이 없어 기준 범위를 산출할 수 없습니다.");
  }

  const allValues: number[] = [];
  cycles.forEach((cycle, index) => {
    const start = `${cycle.peak}-01`;
    const isLast = index === cycles.length - 1;
    const endExclusive = isLast ? `${monthAfter(cycle.trough)}-01` : `${cycles[index + 1].peak}-01`;
    allValues.push(...series.valuesInRange(start, endExclusive));
  });

  return { min: Math.min(...allValues), max: Math.max(...allValues) };
}

/** SPEC.md 4.2절: 미완결 사이클 시작(peak) 이후의 모든 관측치를 반환한다. */
export function getRateValuesSince(series: RateSeries, sinceYearMonth: string): number[] {
  return series.valuesInRange(`${sinceYearMonth}-01`);
}

/**
 * SPEC.md 4.2절 레벨 스코어 산출. 완결 사이클 범위를 기준으로 하되, 미완결(현재)
 * 사이클 값이 그 범위를 벗어나는 극단값일 때만 범위를 확장한다.
 * final_range_max === final_range_min인 경우(사이클 데이터가 1개뿐일 때) 0 나누기
 * 방지를 위해 50으로 고정하고 rangeCollapsed=true를 반환한다 (호출 측에서 경고 로그).
 *
 * RECENT_CYCLES_COUNT=3(SPEC.md의 "3~4개" 중 하한): 실제 FRED USREC은 1854년까지
 * 거슬러 올라가므로 단순히 "최근 4개"를 취하면 1990-91 사이클(정책금리 8%대)이
 * 포함되어, 사용자와 논의해 확정한 9.3절 테스트 기대치(2023-08 DFF≈5.33 → 90~100점)와
 * 어긋난다는 것을 실FRED 데이터로 검증 중 발견했다. 3으로 고정해 항상 2000년 이후
 * 완결 사이클만 사용한다 (PROGRESS.md 가정 및 결정 로그 참조).
 */
const RECENT_CYCLES_COUNT = 3;

export function computeLevelScore(
  series: RateSeries,
  completedCycles: CompletedCycle[],
  incompleteCycle: IncompleteCycle | null,
  asOfDate: string,
): LevelScoreResult {
  const recentCompleted = lastNCycles(completedCycles, RECENT_CYCLES_COUNT);
  const completedRange = getRateMinMax(series, recentCompleted);

  const incompleteValues = incompleteCycle ? getRateValuesSince(series, incompleteCycle.peak) : [];

  const rangeMin = Math.min(completedRange.min, ...incompleteValues);
  const rangeMax = Math.max(completedRange.max, ...incompleteValues);

  const currentRate = series.valueAt(asOfDate);

  if (rangeMax === rangeMin) {
    console.warn("[rate-clock] level score range collapsed (max === min); level_score를 50으로 고정합니다.");
    return { levelScore: 50, rangeMin, rangeMax, rangeCollapsed: true };
  }

  const raw = ((currentRate - rangeMin) / (rangeMax - rangeMin)) * 100;
  const levelScore = clamp(raw, 0, 100);

  return { levelScore, rangeMin, rangeMax, rangeCollapsed: false };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function monthAfter(yyyymm: string): string {
  const [y, m] = yyyymm.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + 1, 1));
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}
