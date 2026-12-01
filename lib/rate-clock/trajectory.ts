import type { RateSeries } from "@/lib/fred/series";
import type { CompletedCycle, IncompleteCycle } from "./types";
import { computeLevelScore } from "./levelScore";
import { computeDirection, type Direction } from "./direction";
import { lastPolicyMoveAt, type PolicyMove, type PolicyMoveKind } from "./policyMoves";

export interface TrajectoryPoint {
  date: string; // "YYYY-MM"
  levelScore: number;
  direction: Direction;
  delta6m: number;
  /** 그 달 1일 실효금리 (사이클 재생 슬라이더 표시용) */
  rate?: number;
  /** 그 달 1일 기준 연준의 마지막 결정 방향 (cyclePath.ts에서 인상기/인하기 판단에 사용) */
  lastMove?: PolicyMoveKind | null;
  lastMoveDate?: string | null;
}

/**
 * SPEC.md 5.1절: 홈 화면 달걀 궤적 그래픽에 쓸 "과거 궤적"을 만든다.
 * SPEC.md는 궤적 데이터의 구체적 산출 방식을 정의하지 않아, 이미 검증된
 * computeLevelScore/computeDirection을 매달 말 시점 기준으로 재사용해 만든다
 * (알고리즘 로직 중복 방지, PROGRESS.md 가정 및 결정 로그 참조).
 * 미완결 사이클의 peak(현재 사이클 시작)부터 asOfDate까지 월 단위로 샘플링한다.
 */
export function buildTrajectory(
  dff: RateSeries,
  completedCycles: CompletedCycle[],
  incompleteCycle: IncompleteCycle | null,
  asOfDate: string,
  policyMoves: PolicyMove[] = [],
): TrajectoryPoint[] {
  const startYearMonth = incompleteCycle?.peak ?? completedCycles[completedCycles.length - 1]?.peak;
  if (!startYearMonth) return [];

  const months = enumerateMonths(startYearMonth, asOfDate.slice(0, 7));

  return months.map((yearMonth) => {
    const date = `${yearMonth}-01`;
    const level = computeLevelScore(dff, completedCycles, incompleteCycle, date);
    const direction = computeDirection(dff, date);
    return {
      date: yearMonth,
      levelScore: Math.round(level.levelScore),
      direction: direction.direction,
      delta6m: direction.delta6m,
      rate: dff.valueAt(date),
      ...lastPolicyMoveAt(policyMoves, date),
    };
  });
}

function enumerateMonths(startYearMonth: string, endYearMonth: string): string[] {
  const months: string[] = [];
  let [y, m] = startYearMonth.split("-").map(Number);
  const [endY, endM] = endYearMonth.split("-").map(Number);

  while (y < endY || (y === endY && m <= endM)) {
    months.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }

  return months;
}
