import type { RateSeries } from "@/lib/fred/series";
import type { CompletedCycle } from "./types";
import { computeDirection } from "./direction";
import { lastPolicyMoveAt, type PolicyMove } from "./policyMoves";
import { buildCyclePath, type CyclePathPoint, type CycleSignal } from "./cyclePath";

/**
 * 과거 경기 사이클 기록.
 *
 * 사이클 경계: NBER 침체가 끝난 달(trough)부터 다음 침체가 끝난 달까지. 현재 사이클(2020-04~)과 같은 기준.
 * 범위: 연준 공식 목표금리가 있는 1982-09 이후 시작한 사이클만 (DFEDTAR → DFEDTARU로 정책 결정을 추출).
 *
 * 과거 사이클의 높이(레벨)는 "그 사이클 안에서의 최고·최저 금리" 기준 0~100 (월평균 실효금리).
 * 처음에는 SPEC 4.2절 레벨 스코어를 그 당시 기준(직전 3개 사이클)으로 계산하려 했지만, 미국 금리가
 * 수십 년간 내려온 탓에 1970~80년대(최고 20%) 기준으로는 1990~2010년대가 전부 "낮음"이 되어
 * 달걀 순환이 보이지 않았다. 그래서 끝난 사이클은 회고적으로 자기 범위 안의 상대 위치로 본다.
 * 현재 사이클은 이 모듈이 아니라 홈 화면과 같은 SPEC 레벨 스코어(cyclePathFromResult)를 쓴다.
 * 사이클 밖 데이터는 쓰지 않으므로 이후 데이터가 늘어도 과거 사이클 결과는 바뀌지 않는다.
 */

export const HISTORY_MIN_START = "1982-09";

export interface CycleHistoryPoint extends CyclePathPoint {
  levelScore: number;
  rate: number; // 그 달 평균 실효금리(DFF)
}

export interface CycleRecord {
  id: string; // 시작 월 YYYY-MM
  start: string; // YYYY-MM (침체 끝)
  end: string; // YYYY-MM (다음 침체 끝)
  months: number;
  peakRate: number;
  lowRate: number;
  /** 시계 방향으로 돈 바퀴 수 */
  laps: number;
  points: CycleHistoryPoint[];
  signals: CycleSignal[];
}

function enumerateMonths(start: string, endInclusive: string): string[] {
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

/** 그 달의 평균 실효금리 (일별 DFF의 잔 출렁임을 없애기 위해) */
function monthlyAverage(dff: RateSeries, month: string): number {
  const [y, m] = month.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  const vals = dff.valuesInRange(`${month}-01`, next);
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

export function buildCycleHistory(params: {
  dff: RateSeries;
  completedCycles: CompletedCycle[];
  policyMoves: PolicyMove[];
  asOfDate: string; // YYYY-MM-DD
  minStart?: string;
}): CycleRecord[] {
  const { dff, completedCycles, policyMoves, asOfDate } = params;
  const minStart = params.minStart ?? HISTORY_MIN_START;
  const asOfMonth = asOfDate.slice(0, 7);

  const troughs = completedCycles.map((c) => c.trough).filter((t) => t >= minStart && t <= asOfMonth);
  // 끝난 사이클만 (다음 침체 끝이 있는 것). 진행 중인 사이클은 홈 화면 데이터로 그린다.
  return troughs.slice(0, -1).map((start, i) => {
    const end = troughs[i + 1];
    const months = enumerateMonths(start, end);
    const rates = months.map((m) => monthlyAverage(dff, m));
    const low = Math.min(...rates);
    const high = Math.max(...rates);
    const inputs = months.map((m, k) => {
      const date = `${m}-01`;
      return {
        date: m,
        levelScore: high === low ? 50 : Math.round(((rates[k] - low) / (high - low)) * 100),
        delta6m: computeDirection(dff, date).delta6m,
        rate: Math.round(rates[k] * 100) / 100,
        ...lastPolicyMoveAt(policyMoves, date),
      };
    });
    const { points, signals } = buildCyclePath(inputs);
    let sweep = 0;
    for (let k = 1; k < points.length; k++) sweep += (points[k].angle - points[k - 1].angle + 360) % 360;
    return {
      id: start,
      start,
      end,
      months: months.length,
      peakRate: Math.round(high * 100) / 100,
      lowRate: Math.round(low * 100) / 100,
      laps: Math.round((sweep / 360) * 100) / 100,
      points: points.map((p, k) => ({
        ...p,
        angle: Math.round(p.angle * 10) / 10,
        progress: Math.round(p.progress * 1000) / 1000,
        levelScore: inputs[k].levelScore,
        rate: inputs[k].rate,
      })),
      signals,
    };
  });
}
