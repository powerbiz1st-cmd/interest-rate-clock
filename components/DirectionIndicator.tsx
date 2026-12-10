import type { Direction, SpeedLabel } from "@/lib/rate-clock/direction";

const ARROWS: Record<Direction, string> = { up: "↑", down: "↓", flat: "→" };
const LABELS: Record<Direction, string> = { up: "상승", down: "하락", flat: "보합" };

/**
 * SPEC.md 5.1/10.6절 접근성 요구사항: 방향을 색상만으로 구분하지 않고,
 * 화살표(↑/↓/→)와 텍스트 라벨을 항상 함께 표시한다.
 */
export function DirectionIndicator({
  direction,
  speedLabel,
}: {
  direction: Direction;
  speedLabel?: SpeedLabel;
}) {
  return (
    <span className={`dir ${direction}`}>
      <span aria-hidden="true" className="arrow">
        {ARROWS[direction]}
      </span>
      <span>{speedLabel ? `${speedLabel} ${LABELS[direction]}` : LABELS[direction]}</span>
    </span>
  );
}
