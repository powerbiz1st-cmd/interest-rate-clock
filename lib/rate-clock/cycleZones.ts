/**
 * 금리시계 위 각도 ↔ 코스톨라니 달걀이론 구간(A~F) 안내.
 *
 * SPEC.md 2절은 "국면을 딱 잘라 확정 판정하지 않는다"고 정한다. 그래서 여기의 구간은
 * 판정이 아니라 "현재 위치가 이론상 어느 설명에 가까운지"를 보여주는 참고 안내다.
 * 화면의 주 요소는 여전히 연속 좌표(시계판 위 위치·궤적)이며, 구간 안내는 사용자 요청으로
 * 추가했다 (PROGRESS.md 가정 및 결정 로그 참조).
 *
 * 시계 각도 규칙(0°=12시, 시계 방향): 12시=상승, 3시=높음, 6시=하락, 9시=낮음.
 * 달걀 그림(위=금리 고점 A, 아래=저점 D, 왼쪽=상승기, 오른쪽=하락기, 시계 방향 순환)을
 * 시계 방향으로 90° 돌린 것과 같아서, 달걀의 A~F가 시계판 위에 그대로 놓인다.
 *   F=30°, A=90°(3시), B=150°, C=210°, D=270°(9시), E=330°
 */

export const DELTA_CLAMP = 0.3; // %p/월. 이 범위를 넘는 값은 각도 계산에서 clamp (시각화 전용)
/** 이보다 작은 6개월 월평균 변화는 '보합'으로 보고 각도를 수평(3시/9시)에 둔다 (0.003 같은 잡음으로 구간이 깜빡이지 않게). */
export const FLAT_EPSILON = 0.01;

/** 레벨 스코어(0~100)와 delta6m(%p/월)을 시계 각도(도, 0=12시, 시계 방향)로 바꾼다. */
export function clockAngle(levelScore: number, delta6m: number): number {
  const x = (levelScore - 50) / 50; // -1(낮음) ~ +1(높음)
  const d = Math.abs(delta6m) < FLAT_EPSILON ? 0 : delta6m;
  const y = Math.max(-1, Math.min(1, d / DELTA_CLAMP)); // -1(하락) ~ +1(상승)
  const math = (Math.atan2(y, x) * 180) / Math.PI; // 0=오른쪽, 90=위
  return (((90 - math) % 360) + 360) % 360;
}

export type ZoneKey = "EF" | "FA" | "AB" | "BC" | "CD" | "DE";

export interface CycleZone {
  key: ZoneKey;
  from: string; // 시작 지점 문자
  to: string; // 끝 지점 문자
  start: number; // 시작 각도 (포함)
  name: string;
  half: "호황기" | "불황기";
  color: string;
  desc: string;
  theory: string;
}

/** 시계 방향 순서. 각 구간은 60°. */
export const CYCLE_ZONES: CycleZone[] = [
  {
    key: "FA",
    from: "F",
    to: "A",
    start: 30,
    name: "과열 · 금리 고점 접근",
    half: "호황기",
    color: "#f5c542",
    desc: "경기 과열과 인플레이션 우려로 금리 인상이 막바지에 이르는 구간이에요. 기업 실적과 소비가 정점 부근이에요.",
    theory: "F 지점: 예금 입금 · 주식 매도",
  },
  {
    key: "AB",
    from: "A",
    to: "B",
    start: 90,
    name: "금리 고점권 · 인하 전환",
    half: "불황기",
    color: "#f5a524",
    desc: "긴축이 정점에 이르러 금리가 높게 유지되다가 인하로 돌아서는 구간이에요.",
    theory: "B 지점: 예금 인출 · 채권 투자",
  },
  {
    key: "BC",
    from: "B",
    to: "C",
    start: 150,
    name: "경기 둔화 · 금리 인하기",
    half: "불황기",
    color: "#ff8a3d",
    desc: "투자 심리가 식고 경기가 둔화되면서 금리를 내리는 구간이에요.",
    theory: "B~C 사이: 채권 보유",
  },
  {
    key: "CD",
    from: "C",
    to: "D",
    start: 210,
    name: "불황 · 금리 저점 접근",
    half: "불황기",
    color: "#ff6b6b",
    desc: "불경기로 실적과 소비가 위축되고, 금리 인하가 막바지에 이르는 구간이에요.",
    theory: "C 지점: 채권 매도 · 부동산 투자",
  },
  {
    key: "DE",
    from: "D",
    to: "E",
    start: 270,
    name: "금리 저점권 · 경기 회복",
    half: "호황기",
    color: "#4f8dff",
    desc: "낮은 금리와 풍부한 유동성으로 경기가 바닥을 지나 회복되기 시작하는 구간이에요.",
    theory: "E 지점: 주식 투자 · 부동산 매도",
  },
  {
    key: "EF",
    from: "E",
    to: "F",
    start: 330,
    name: "호황 · 금리 인상기",
    half: "호황기",
    color: "#3ddc97",
    desc: "경기가 살아나며 금리를 올리기 시작하는 구간이에요. 기업 실적과 소비가 늘어나요.",
    theory: "E~F 사이: 주식 보유",
  },
];

/** 지점(A~F)의 시계 각도 */
export const CYCLE_POINTS: { letter: string; angle: number; label?: string }[] = [
  { letter: "A", angle: 90, label: "금리 고점" },
  { letter: "B", angle: 150 },
  { letter: "C", angle: 210 },
  { letter: "D", angle: 270, label: "금리 저점" },
  { letter: "E", angle: 330 },
  { letter: "F", angle: 30 },
];

export function zoneForAngle(angle: number): CycleZone {
  const a = ((angle % 360) + 360) % 360;
  // EF 구간은 330°~30°로 0°를 걸친다.
  const shifted = (a - 30 + 360) % 360; // FA 시작(30°)을 0으로
  const idx = Math.floor(shifted / 60);
  return CYCLE_ZONES[idx];
}

export function nextZone(zone: CycleZone): CycleZone {
  const i = CYCLE_ZONES.findIndex((z) => z.key === zone.key);
  return CYCLE_ZONES[(i + 1) % CYCLE_ZONES.length];
}

export interface JourneySegment {
  zone: CycleZone;
  from: string; // YYYY-MM
  to: string; // YYYY-MM
  months: number;
}

/**
 * 월별 궤적을 "지나온 구간" 목록으로 압축한다 (같은 구간이 이어지는 달은 하나로 묶음).
 * minMonths보다 짧게 스쳐 간 구간은 바로 앞 구간에 흡수해 잡음을 줄인다 (마지막 구간은 현재라서 유지).
 */
export function buildJourney(
  points: { date: string; levelScore: number; delta6m: number }[],
  minMonths = 2,
): JourneySegment[] {
  const raw: JourneySegment[] = [];
  for (const p of points) {
    const zone = zoneForAngle(clockAngle(p.levelScore, p.delta6m));
    const last = raw[raw.length - 1];
    if (last && last.zone.key === zone.key) {
      last.to = p.date;
      last.months += 1;
    } else {
      raw.push({ zone, from: p.date, to: p.date, months: 1 });
    }
  }

  const merged: JourneySegment[] = [];
  raw.forEach((seg, i) => {
    const isLast = i === raw.length - 1;
    const prev = merged[merged.length - 1];
    if (prev && !isLast && seg.months < minMonths) {
      prev.to = seg.to;
      prev.months += seg.months;
      return;
    }
    if (prev && prev.zone.key === seg.zone.key) {
      prev.to = seg.to;
      prev.months += seg.months;
      return;
    }
    merged.push({ ...seg });
  });
  return merged;
}
