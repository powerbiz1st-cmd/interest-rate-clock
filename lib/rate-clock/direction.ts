import type { RateSeries } from "@/lib/fred/series";

export type Direction = "up" | "down" | "flat";
export type SpeedLabel = "빠르게" | "완만하게";

export interface DirectionResult {
  currentRate: number;
  delta6m: number;
  delta3m: number;
  direction: Direction;
  speed: number;
  speedLabel: SpeedLabel;
}

/**
 * SPEC.md 4.3~4.4절: 6개월/3개월 변화율로 방향과 속도를 산출한다.
 * threshold(기본 0.10 %p/월)는 RATE_CLOCK_SPEED_THRESHOLD 환경변수로 조정 가능.
 */
export function computeDirection(
  series: RateSeries,
  asOfDate: string,
  thresholdFast: number = defaultThresholdFast(),
): DirectionResult {
  const currentRate = series.valueAt(asOfDate);
  const rate6mAgo = series.valueAtMonthsAgo(6, asOfDate);
  const rate3mAgo = series.valueAtMonthsAgo(3, asOfDate);

  const delta6m = (currentRate - rate6mAgo) / 6;
  const delta3m = (currentRate - rate3mAgo) / 3;

  const direction: Direction = delta6m > 0 ? "up" : delta6m < 0 ? "down" : "flat";
  const speed = Math.abs(delta6m);
  const speedLabel: SpeedLabel = speed > thresholdFast ? "빠르게" : "완만하게";

  return { currentRate, delta6m, delta3m, direction, speed, speedLabel };
}

function defaultThresholdFast(): number {
  const fromEnv = process.env.RATE_CLOCK_SPEED_THRESHOLD;
  return fromEnv ? Number(fromEnv) : 0.1;
}
