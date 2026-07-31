import type { UsrecPoint } from "./types";

export interface RecessionPeriod {
  start: string; // "YYYY-MM"
  end: string; // "YYYY-MM"
}

/** SPEC.md 5.3절: 차트에 음영 표시할 실제 USREC=1 구간(연속 run) 자체를 반환한다. */
export function extractRecessionPeriods(series: UsrecPoint[]): RecessionPeriod[] {
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));
  const periods: RecessionPeriod[] = [];
  let runStart: string | null = null;
  let prevDate: string | null = null;

  for (const point of sorted) {
    if (point.value === 1 && runStart === null) {
      runStart = point.date;
    }
    if (point.value === 0 && runStart !== null && prevDate) {
      periods.push({ start: runStart, end: prevDate });
      runStart = null;
    }
    prevDate = point.date;
  }
  if (runStart !== null && prevDate) {
    periods.push({ start: runStart, end: prevDate });
  }

  return periods;
}
