/** 각 점은 날짜와 시계판 각도만 있으면 된다 */
type AnglePoint = { date: string; angle: number };

/** 시안 공통 기하 도구. 각도는 0°=12시, 시계 방향. */
export const rad = (deg: number) => (deg * Math.PI) / 180;
export const polar = (cx: number, cy: number, deg: number, r: number) => ({
  x: cx + r * Math.sin(rad(deg)),
  y: cy - r * Math.cos(rad(deg)),
});
export const fwd = (a: number, b: number) => (b - a + 360) % 360;

/** 중심 (cx,cy), 반지름 r의 원호 (a0에서 시계 방향으로 sweep°) — stroke용 */
export function arc(cx: number, cy: number, r: number, a0: number, sweep: number) {
  const s = Math.min(Math.max(sweep, 0), 359.99);
  const p0 = polar(cx, cy, a0, r);
  const p1 = polar(cx, cy, a0 + s, r);
  return `M ${p0.x} ${p0.y} A ${r} ${r} 0 ${s > 180 ? 1 : 0} 1 ${p1.x} ${p1.y}`;
}

/** 두 반지름 사이 띠 조각 (a0에서 시계 방향으로 sweep°) — fill용 */
export function band(cx: number, cy: number, r0: number, r1: number, a0: number, sweep: number) {
  const s = Math.min(Math.max(sweep, 0), 359.99);
  const large = s > 180 ? 1 : 0;
  const o0 = polar(cx, cy, a0, r1);
  const o1 = polar(cx, cy, a0 + s, r1);
  const i1 = polar(cx, cy, a0 + s, r0);
  const i0 = polar(cx, cy, a0, r0);
  return `M ${o0.x} ${o0.y} A ${r1} ${r1} 0 ${large} 1 ${o1.x} ${o1.y} L ${i1.x} ${i1.y} A ${r0} ${r0} 0 ${large} 0 ${i0.x} ${i0.y} Z`;
}

/** 부채꼴 (중심에서 시작) */
export function wedge(cx: number, cy: number, r: number, a0: number, sweep: number) {
  const p0 = polar(cx, cy, a0, r);
  const p1 = polar(cx, cy, a0 + sweep, r);
  return `M ${cx} ${cy} L ${p0.x} ${p0.y} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${p1.x} ${p1.y} Z`;
}

export interface LapInfo {
  /** 지금 각도 */
  now: number;
  /** 사이클 시작 각도 (진행 호 시작점). 한 바퀴를 넘기면 지금에서 360° 뒤 */
  start: number;
  /** 시작부터 지금까지 시계 방향 진행량 (최대 360) */
  sweep: number;
  startDate: string;
  /** 사이클 첫 달의 각도와, 그때부터 시계 방향으로 돈 누적 각도 (한 바퀴를 넘어도 계속 커짐) */
  origin: number;
  total: number;
  /** 매년 1월 위치 (진행 호 위 눈금용) */
  years: { angle: number; year: string }[];
}

/** 경로에서 "이번 사이클이 시작점부터 지금까지 얼마나 돌았는지"를 뽑는다. */
export function lapInfo(path: AnglePoint[]): LapInfo {
  if (path.length === 0) return { now: 270, start: 270, sweep: 0, startDate: "", years: [], origin: 270, total: 0 };
  let total = 0;
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    total += fwd(path[i - 1].angle, path[i].angle);
    cum.push(total);
  }
  const now = path[path.length - 1].angle;
  const sweep = Math.min(total, 360);
  const startCum = total - sweep;
  const start = (now - sweep + 360) % 360;
  const years: { angle: number; year: string }[] = [];
  path.forEach((p, i) => {
    if (p.date.endsWith("-01") && cum[i] >= startCum && !years.some((y) => y.year === p.date.slice(0, 4))) {
      years.push({ angle: p.angle, year: p.date.slice(0, 4) });
    }
  });
  return { now, start, sweep, startDate: path[0].date, years, origin: path[0].angle, total };
}
