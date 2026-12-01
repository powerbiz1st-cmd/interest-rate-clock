import type { CompletedCycle, IncompleteCycle } from "./types";
import type { Direction, SpeedLabel } from "./direction";
import type { CpiTrend } from "./cpi";
import type { TrajectoryPoint } from "./trajectory";
import type { LastPolicyMove, PolicyMove } from "./policyMoves";

/**
 * SPEC.md 1.2절 면책 문구 원문(전체 버전). 6절 데이터 모델 예시의 축약 문구 대신
 * 1.2절에 명시된 전체 문구를 그대로 사용한다 (핵심 원칙 문구는 축약하지 않음).
 */
export const DISCLAIMER_TEXT =
  "이 정보는 코스톨라니 달걀이론에 기반한 알고리즘 산출 결과이며, 전쟁·팬데믹 등 외부 충격에 따라 실제 시장과 다를 수 있습니다. 투자 판단의 참고 자료일 뿐 투자 권유가 아닙니다.";

export interface RateClockResult {
  asOf: string;
  policyRate: {
    current: number;
    targetRangeLower: number;
    targetRangeUpper: number;
  };
  levelScore: number;
  direction: {
    delta6m: number;
    direction: Direction;
    speedLabel: SpeedLabel;
  };
  cpi: {
    yoy: number;
    trend: CpiTrend;
  };
  cautionFlag: string | null;
  cycleContext: {
    completedCycles: CompletedCycle[];
    incompleteCycle: IncompleteCycle | null;
  };
  summaryText: string;
  disclaimer: string;
}

export interface DataFreshness {
  lastRefreshedAt: string;
  isStale: boolean;
}

export interface CachedRateClockResult extends RateClockResult {
  dataFreshness: DataFreshness;
  /** SPEC.md 5.1절 달걀 궤적 그래픽용 과거 (levelScore, direction) 시계열. */
  trajectory: TrajectoryPoint[];
  /** asOf 기준 연준의 마지막 결정 (금리시계 한 방향 순환 위치 계산용). 이전 캐시에는 없을 수 있음. */
  policyMove?: LastPolicyMove;
  /** 2015년 이후 최근 연준 결정 (최대 12개, 오래된 순) */
  recentMoves?: PolicyMove[];
}
