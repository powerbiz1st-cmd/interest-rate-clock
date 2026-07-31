import type { FredObservation, RatePoint } from "./types";

/**
 * FRED observations 배열을 파싱한다.
 * "." (결측치 표기)는 제외하고, 나머지는 날짜 오름차순으로 정렬해 반환한다.
 */
export function parseObservations(observations: FredObservation[]): RatePoint[] {
  return observations
    .filter((obs) => obs.value !== ".")
    .map((obs) => ({ date: obs.date, value: Number(obs.value) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export class RateSeries {
  private readonly points: RatePoint[];

  constructor(points: RatePoint[]) {
    this.points = [...points].sort((a, b) => a.date.localeCompare(b.date));
  }

  static fromObservations(observations: FredObservation[]): RateSeries {
    return new RateSeries(parseObservations(observations));
  }

  get all(): RatePoint[] {
    return this.points;
  }

  latest(): RatePoint {
    if (this.points.length === 0) {
      throw new Error("RateSeries가 비어 있습니다.");
    }
    return this.points[this.points.length - 1];
  }

  /**
   * 주어진 날짜(YYYY-MM-DD) 이하 중 가장 최근 값을 반환한다.
   * 주말·공휴일처럼 해당 날짜에 직접적인 관측치가 없으면 직전 영업일 값으로 forward-fill된다.
   */
  valueAt(date: string): number {
    let result: RatePoint | null = null;
    for (const point of this.points) {
      if (point.date > date) break;
      result = point;
    }
    if (!result) {
      throw new Error(`${date} 이전에 사용 가능한 데이터가 없습니다.`);
    }
    return result.value;
  }

  /**
   * asOfDate(기본값: 최신 관측일) 기준 monthsAgo개월 전 시점의 값을 forward-fill 규칙으로 조회한다.
   */
  valueAtMonthsAgo(monthsAgo: number, asOfDate?: string): number {
    const baseDate = asOfDate ?? this.latest().date;
    const targetDate = shiftMonths(baseDate, -monthsAgo);
    return this.valueAt(targetDate);
  }

  /**
   * [start, endExclusive) 구간의 값들을 반환한다. 구간 시작 시점에 정확히 일치하는
   * 관측치가 없어도 forward-fill된 시작 시점의 값을 포함해, 구간 전체 동안 유지된
   * 금리 수준이 min/max 계산에서 누락되지 않도록 한다.
   */
  valuesInRange(start: string, endExclusive?: string): number[] {
    const startValue = this.valueAt(start);
    const within = this.points
      .filter((p) => p.date >= start && (endExclusive === undefined || p.date < endExclusive))
      .map((p) => p.value);
    return [startValue, ...within];
  }

  /**
   * 이 시리즈를 원본 지수(index) 값으로 간주해, 각 시점의 "12개월 전 대비 변화율(%)"
   * 시계열로 변환한다. FRED의 CPILFESL(근원 CPI)은 YoY %가 아니라 지수 값 자체이므로
   * (SPEC.md 3절이 "CPILFESL"을 바로 "근원 CPI (YoY)"라고 표기한 것은 부정확함 — 실제
   * FRED 응답으로 검증), 이 메서드로 직접 YoY를 계산해야 한다.
   * 12개월 전 데이터가 없는 초반 구간은 결과에서 제외된다.
   */
  toYoY(): RateSeries {
    const yoyPoints: RatePoint[] = [];
    for (const point of this.points) {
      const yearAgoDate = shiftMonths(point.date, -12);
      if (yearAgoDate < this.points[0].date) continue;
      const baseValue = this.valueAt(yearAgoDate);
      if (baseValue === 0) continue;
      yoyPoints.push({ date: point.date, value: ((point.value - baseValue) / baseValue) * 100 });
    }
    return new RateSeries(yoyPoints);
  }
}

function shiftMonths(dateStr: string, months: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + months, d));
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}
