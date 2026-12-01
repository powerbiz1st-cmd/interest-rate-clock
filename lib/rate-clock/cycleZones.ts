/**
 * 금리시계 위 각도 ↔ 코스톨라니 달걀이론 구간(A~F) 안내.
 *
 * SPEC.md 2절은 "국면을 딱 잘라 확정 판정하지 않는다"고 정한다. 그래서 여기의 구간은
 * 판정이 아니라 "현재 위치가 이론상 어느 설명에 가까운지"를 보여주는 참고 안내다.
 * 화면의 주 요소는 여전히 연속 좌표(시계판 위 위치·궤적)이며, 구간 안내는 사용자 요청으로
 * 추가했다 (PROGRESS.md 가정 및 결정 로그 참조).
 *
 * 시계판 배치 (0°=12시, 시계 방향): 달걀 그림(위=금리 고점 A, 아래=저점 D, 왼쪽=인상기,
 * 오른쪽=인하기, 시계 방향 순환)을 시계 방향으로 90° 돌린 모양이다.
 *   F=30°, A=90°(3시), B=150°, C=210°, D=270°(9시), E=330°
 * 위쪽 반원(D→E→F→A)이 금리 인상기·호황기, 아래쪽 반원(A→B→C→D)이 인하기·불황기다.
 * 실제 위치 계산은 cyclePath.ts (정책 국면 + 레벨 스코어, 한 방향 순환).
 */

export type ZoneKey = "EF" | "FA" | "AB" | "BC" | "CD" | "DE";

export interface CycleZone {
  key: ZoneKey;
  from: string; // 시작 지점 문자
  to: string; // 끝 지점 문자
  start: number; // 시작 각도 (포함)
  name: string;
  short: string; // 시계판 위에 쓰는 짧은 이름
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
    short: "과열",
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
    short: "고점권",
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
    short: "둔화",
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
    short: "불황",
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
    short: "회복",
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
    short: "호황",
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
 * 월별 위치를 "지나온 구간" 목록으로 압축한다 (같은 구간이 이어지는 달은 하나로 묶음).
 * minMonths보다 짧게 스쳐 간 구간은 바로 앞 구간에 흡수해 잡음을 줄인다 (마지막 구간은 현재라서 유지).
 */
export function buildJourney(points: { date: string; angle: number }[], minMonths = 2): JourneySegment[] {
  const raw: JourneySegment[] = [];
  for (const p of points) {
    const zone = zoneForAngle(p.angle);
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

/* ------------------------------------------------------------------
 * 코스톨라니 달걀이론의 자산별 가이드 (예금 · 채권 · 부동산 · 주식)
 *
 * 달걀 그림의 지점별 행동(F: 예금 입금·주식 매도 / B: 예금 인출·채권 투자 /
 * C: 채권 매도·부동산 투자 / E: 부동산 매도·주식 투자)을 구간 단위로 풀어 쓴 것.
 * 각 구간에서는 직전 지점에서 옮겨 간 자산을 들고 있다가, 다음 지점에서 다음 자산으로 옮긴다.
 * "시장 자금이 어디에서 어디로 옮겨 가는지"를 읽는 참고 지표이며 투자 권유가 아니다.
 * ------------------------------------------------------------------ */

export type AssetKey = "deposit" | "bond" | "realEstate" | "stock";
/** in: 자금이 들어가는 중 / hold: 들고 있음 / ready: 다음 차례로 준비 / out: 빠져나가는 중 / wait: 관망 */
export type AssetStance = "in" | "hold" | "ready" | "out" | "wait";

export const ASSETS: { key: AssetKey; label: string }[] = [
  { key: "deposit", label: "예금" },
  { key: "bond", label: "채권" },
  { key: "realEstate", label: "부동산" },
  { key: "stock", label: "주식" },
];

export const STANCE_LABEL: Record<AssetStance, string> = {
  in: "유입",
  hold: "보유",
  ready: "준비",
  out: "유출",
  wait: "관망",
};

export interface AssetGuide {
  /** 이 구간에서 자금이 빠져나가는 곳 → 들어가는 곳 */
  flowFrom: AssetKey;
  flowTo: AssetKey;
  flowNote: string;
  assets: Record<AssetKey, { stance: AssetStance; note: string }>;
}

export const ASSET_GUIDE: Record<ZoneKey, AssetGuide> = {
  EF: {
    flowFrom: "realEstate",
    flowTo: "stock",
    flowNote: "E에서 부동산을 정리한 자금이 주식으로 옮겨 가 상승장을 이끌어요. F에 가까워지면 주식 비중을 줄일 준비를 해요.",
    assets: {
      deposit: { stance: "wait", note: "금리가 오르는 중이라 아직 이르러요" },
      bond: { stance: "wait", note: "금리 상승기엔 채권 값이 떨어져요" },
      realEstate: { stance: "out", note: "E에서 매도한 뒤 비중이 낮아요" },
      stock: { stance: "hold", note: "비중이 가장 큰 자산이에요" },
    },
  },
  FA: {
    flowFrom: "stock",
    flowTo: "deposit",
    flowNote: "F를 지나며 주식에서 빠진 자금이 높아진 금리를 좇아 예금으로 들어가요.",
    assets: {
      deposit: { stance: "in", note: "고금리 예금으로 자금이 모여요" },
      bond: { stance: "ready", note: "금리 고점(A) 뒤 매수를 준비해요" },
      realEstate: { stance: "wait", note: "고금리 부담으로 관망해요" },
      stock: { stance: "out", note: "F 지점: 주식 매도" },
    },
  },
  AB: {
    flowFrom: "deposit",
    flowTo: "bond",
    flowNote: "금리가 정점을 찍고 내려가기 시작하면 예금에서 나온 자금이 채권으로 옮겨 가요 (금리가 내리면 채권 값이 올라요).",
    assets: {
      deposit: { stance: "out", note: "B 지점: 예금 인출" },
      bond: { stance: "in", note: "B 지점: 채권 투자" },
      realEstate: { stance: "wait", note: "아직 금리가 높아요" },
      stock: { stance: "wait", note: "경기 둔화 우려로 관망해요" },
    },
  },
  BC: {
    flowFrom: "deposit",
    flowTo: "bond",
    flowNote: "금리 인하가 이어지는 동안 채권이 수익을 내요. C에 가까워지면 채권을 정리하고 부동산을 준비해요.",
    assets: {
      deposit: { stance: "out", note: "예금 금리가 내려가요" },
      bond: { stance: "hold", note: "금리 인하로 값이 오르는 구간이에요" },
      realEstate: { stance: "ready", note: "C 지점 매수를 준비해요" },
      stock: { stance: "wait", note: "실적 둔화로 관망해요" },
    },
  },
  CD: {
    flowFrom: "bond",
    flowTo: "realEstate",
    flowNote: "C를 지나며 채권에서 나온 자금이 낮아진 금리를 업고 부동산으로 들어가요.",
    assets: {
      deposit: { stance: "wait", note: "저금리라 매력이 낮아요" },
      bond: { stance: "out", note: "C 지점: 채권 매도" },
      realEstate: { stance: "in", note: "C 지점: 부동산 투자" },
      stock: { stance: "ready", note: "저점(D) 뒤 매수를 준비해요" },
    },
  },
  DE: {
    flowFrom: "realEstate",
    flowTo: "stock",
    flowNote: "금리 저점을 지나 유동성이 풀리면 부동산에서 주식으로 자금이 옮겨 가기 시작해요 (E 지점).",
    assets: {
      deposit: { stance: "wait", note: "저금리가 이어져요" },
      bond: { stance: "wait", note: "금리 반등 위험이 있어요" },
      realEstate: { stance: "hold", note: "E 지점에서 매도해요" },
      stock: { stance: "ready", note: "E 지점: 주식 투자" },
    },
  },
};
