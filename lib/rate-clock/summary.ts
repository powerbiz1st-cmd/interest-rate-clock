import type { Direction, SpeedLabel } from "./direction";

export type LevelLabel = "낮음" | "중간" | "높음";
export type DirectionLabel = "하락" | "상승" | "보합";

/** SPEC.md 4.6절: 0~100 연속 스코어를 보조 설명용 3단계 라벨로 변환한다 (주 시각 요소는 아님). */
export function levelLabel(levelScore: number): LevelLabel {
  if (levelScore < 30) return "낮음";
  if (levelScore > 70) return "높음";
  return "중간";
}

function directionLabel(direction: Direction): DirectionLabel {
  if (direction === "down") return "하락";
  if (direction === "up") return "상승";
  return "보합";
}

/**
 * SPEC.md 4.6절: 사실 기반 요약 문장을 생성한다.
 * SPEC.md 1.2절 핵심 원칙(미래 예측 금지)에 따라 과거~현재 상태만 서술하며,
 * "예상/전망" 등 예측성 표현을 포함하지 않는다.
 */
export function generateSummary(
  levelScore: number,
  direction: Direction,
  speedLabel: SpeedLabel,
  cautionFlag: string | null,
): string {
  const level = levelLabel(levelScore);

  let summary: string;
  if (direction === "flat") {
    summary = `현재 정책금리는 사이클 내에서 ${level} 구간에 있으며, 보합 상태를 유지하고 있습니다.`;
  } else {
    summary = `현재 정책금리는 사이클 내에서 ${level} 구간에 있으며, ${speedLabel} ${directionLabel(direction)} 하는 중입니다.`;
  }

  if (cautionFlag) {
    summary += ` (${cautionFlag})`;
  }

  return summary;
}
