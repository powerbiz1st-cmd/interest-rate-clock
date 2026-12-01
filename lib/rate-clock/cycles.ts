import type { CompletedCycle, CycleBoundaries, IncompleteCycle, UsrecPoint } from "./types";

/**
 * NBER USREC(월별 0/1) 시계열에서 경기 사이클의 peak/trough 경계를 산출한다.
 * SPEC.md 4.1절: USREC=1 구간의 시작 "직전 달"을 peak, 구간의 마지막 달을 trough로 정의한다.
 * 마지막 완결 사이클 이후 아직 다음 침체가 시작되지 않았다면 "미완결 사이클"로 별도 반환한다
 * (peak = 마지막 완결 사이클의 trough, trough = null).
 */
export function extractPeakTroughPairs(series: UsrecPoint[]): CycleBoundaries {
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));

  const completedCycles: CompletedCycle[] = [];
  let runStart: string | null = null;
  let prevDate: string | null = null;
  let prevValue: 0 | 1 = 0;

  for (const point of sorted) {
    if (point.value === 1 && prevValue === 0) {
      runStart = point.date;
    }
    if (point.value === 0 && prevValue === 1 && runStart && prevDate) {
      completedCycles.push({ peak: monthBefore(runStart), trough: prevDate });
      runStart = null;
    }
    prevValue = point.value;
    prevDate = point.date;
  }

  const lastCompleted = completedCycles[completedCycles.length - 1] ?? null;
  const incompleteCycle: IncompleteCycle | null = lastCompleted ? { peak: lastCompleted.trough, trough: null } : null;

  return { completedCycles, incompleteCycle };
}

/** 최근 n개의 완결 사이클을 반환한다 (데이터가 n개 미만이면 있는 만큼만 반환). */
export function lastNCycles(cycles: CompletedCycle[], n: number): CompletedCycle[] {
  return cycles.slice(-n);
}

function monthBefore(yyyymm: string): string {
  const [y, m] = yyyymm.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 - 1, 1));
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}
