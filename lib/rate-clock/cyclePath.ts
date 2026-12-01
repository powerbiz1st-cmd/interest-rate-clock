import type { PolicyMoveKind } from "./policyMoves";

/**
 * 금리시계 위치를 "한 방향(시계 방향)으로만 도는" 코스톨라니 달걀 순환으로 계산한다.
 *
 * 이전 방식(레벨 × 6개월 변화 속도 → 각도)은 인하 도중 동결만 해도 속도가 0이 되어
 * 점이 금리 고점(A)으로 되돌아가는 역행이 생겼다. 달걀 그림의 구조를 그대로 따르면:
 *   - 어느 쪽(인상기/인하기)에 있는지는 연준의 마지막 결정 방향(목표 레인지 인상/인하)
 *   - 그 쪽 경로 위의 높이는 금리 수준(레벨 스코어)
 * 인하기에는 금리가 내리거나 멈출 뿐이므로 점은 앞으로 가거나 제자리에 있다.
 *
 *   인하기(아래 반원, A→B→C→D): angle =  90 + 180 × (1 − L/100)
 *   인상기(위 반원,   D→E→F→A): angle = 270 + 180 × (L/100)   (360 넘으면 0부터)
 *
 * 국면 전환 규칙(히스테리시스):
 *   - 인하기 → 인상기: 저점 근처(L ≤ SWITCH_LOW)에서 인상이 나오면 정상 순환으로 전환.
 *     그 밖에서의 인상은 "역행 신호"로만 기록하고 위치는 유지. 같은 방향 결정이
 *     REVERSAL_CONFIRM번 이어지면 "저점을 거치지 않은 국면 전환"으로 보고 전환한다.
 *   - 인상기 → 인하기: 고점 근처(L ≥ SWITCH_HIGH)에서의 인하면 정상 전환, 나머지는 같은 규칙.
 *   - 국면이 바뀌면 항상 시계 방향 앞쪽으로 넘어가므로 역행이 생기지 않는다.
 *   - 같은 국면 안에서는 진행도가 줄어들지 않는다(레벨 스코어의 작은 흔들림은 제자리).
 */

export const SWITCH_LOW = 35;
export const SWITCH_HIGH = 65;
export const REVERSAL_CONFIRM = 2;

export type CycleSide = "rising" | "falling";

export interface CyclePathInput {
  date: string; // YYYY-MM
  levelScore: number;
  lastMove: PolicyMoveKind | null;
  lastMoveDate: string | null;
  delta6m: number; // 정책 결정 이력이 없을 때 처음 국면을 정하는 데만 사용
}

export interface CyclePathPoint {
  date: string;
  side: CycleSide;
  progress: number; // 0~1, 그 국면 경로에서의 진행도
  angle: number; // 0~360, 0=12시 시계 방향
  held: boolean; // 역행을 막기 위해 제자리에 둔 달
}

export interface CycleSignal {
  date: string; // YYYY-MM (결정이 있었던 달)
  kind: "reversal" | "early-switch";
  text: string;
}

export interface CyclePath {
  points: CyclePathPoint[];
  signals: CycleSignal[];
}

const sideOf = (move: PolicyMoveKind): CycleSide => (move === "hike" ? "rising" : "falling");
const progressOf = (side: CycleSide, level: number) => {
  const l = Math.max(0, Math.min(100, level)) / 100;
  return side === "rising" ? l : 1 - l;
};
export const angleOf = (side: CycleSide, progress: number) =>
  side === "falling" ? 90 + 180 * progress : (270 + 180 * progress) % 360;

const ym = (d: string) => d.slice(0, 7);

export interface CyclePathOptions {
  /**
   * 사이클 첫 달을 금리 저점(D)으로 고정하고, 그 다음 첫 인상은 레벨과 상관없이 정상 순환으로 본다.
   * 한국처럼 "인상 직전 마지막 인하"로 사이클을 나눌 때 쓴다 (정의상 시작점이 저점).
   */
  startAtTrough?: boolean;
}

export function buildCyclePath(inputs: CyclePathInput[], opts: CyclePathOptions = {}): CyclePath {
  const points: CyclePathPoint[] = [];
  const signals: CycleSignal[] = [];
  let side: CycleSide | null = null;
  let progress = 0;
  let seenMoveDate: string | null = null;
  let counterMoves = 0;
  let atTrough = false; // startAtTrough로 D에서 출발해 아직 첫 인상이 나오지 않음

  for (const p of inputs) {
    if (side === null) {
      if (opts.startAtTrough) {
        side = "falling";
        progress = 1; // D
        atTrough = true;
      } else {
        side = p.lastMove ? sideOf(p.lastMove) : p.delta6m < 0 ? "falling" : "rising";
        progress = progressOf(side, p.levelScore);
      }
      seenMoveDate = p.lastMoveDate;
    } else if (p.lastMoveDate && p.lastMoveDate !== seenMoveDate && p.lastMove) {
      // 새 정책 결정
      seenMoveDate = p.lastMoveDate;
      const moveSide = sideOf(p.lastMove);
      if (moveSide === side) {
        counterMoves = 0;
      } else {
        counterMoves += 1;
        const normal = (atTrough && p.lastMove === "hike") || (side === "falling" ? p.levelScore <= SWITCH_LOW : p.levelScore >= SWITCH_HIGH);
        atTrough = false;
        const label = p.lastMove === "hike" ? "인하 국면 중 금리 인상" : "인상 국면 중 금리 인하";
        if (normal) {
          side = moveSide;
          progress = progressOf(side, p.levelScore);
          counterMoves = 0;
        } else if (counterMoves >= REVERSAL_CONFIRM) {
          signals.push({
            date: ym(p.lastMoveDate),
            kind: "early-switch",
            text: `${label}이 이어져 ${side === "falling" ? "저점(D)" : "고점(A)"}을 거치지 않고 국면이 바뀐 것으로 봤어요.`,
          });
          side = moveSide;
          progress = progressOf(side, p.levelScore);
          counterMoves = 0;
        } else {
          signals.push({
            date: ym(p.lastMoveDate),
            kind: "reversal",
            text: `${label} — 순환 방향과 반대인 결정이라 위치는 그대로 두고 신호로만 표시해요.`,
          });
        }
      }
    }

    const candidate = progressOf(side, p.levelScore);
    const held = candidate < progress;
    progress = Math.max(progress, candidate);
    points.push({ date: p.date, side, progress, angle: angleOf(side, progress), held });
  }

  return { points, signals };
}

/**
 * 캐시된 결과(월별 궤적 + 현재 값)로 시계판 경로를 만든다. 마지막 점이 "지금".
 * 이전 캐시처럼 정책 결정 정보가 없으면 첫 달의 6개월 변화 방향으로만 국면을 정한다.
 */
export function cyclePathFromResult(
  trajectory: { date: string; levelScore: number; delta6m: number; lastMove?: PolicyMoveKind | null; lastMoveDate?: string | null }[],
  current: { asOf: string; levelScore: number; delta6m: number; lastMove?: PolicyMoveKind | null; lastMoveDate?: string | null },
): CyclePath {
  const last = trajectory[trajectory.length - 1];
  const inputs: CyclePathInput[] = [
    ...trajectory.map((t) => ({
      date: t.date,
      levelScore: t.levelScore,
      delta6m: t.delta6m,
      lastMove: t.lastMove ?? null,
      lastMoveDate: t.lastMoveDate ?? null,
    })),
    {
      date: ym(current.asOf),
      levelScore: current.levelScore,
      delta6m: current.delta6m,
      lastMove: current.lastMove ?? last?.lastMove ?? null,
      lastMoveDate: current.lastMoveDate ?? last?.lastMoveDate ?? null,
    },
  ];
  return buildCyclePath(inputs);
}
