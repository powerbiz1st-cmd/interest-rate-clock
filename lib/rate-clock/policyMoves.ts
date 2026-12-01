import type { RateSeries } from "@/lib/fred/series";

export type PolicyMoveKind = "hike" | "cut";

export interface PolicyMove {
  date: string; // YYYY-MM-DD (목표 레인지 상단이 바뀐 날)
  kind: PolicyMoveKind;
  delta: number; // %p
}

export interface LastPolicyMove {
  lastMove: PolicyMoveKind | null;
  lastMoveDate: string | null; // YYYY-MM-DD
}

/** 목표 레인지 상단(DFEDTARU)이 바뀐 날을 연준의 인상/인하 결정으로 본다. */
export function extractPolicyMoves(target: RateSeries): PolicyMove[] {
  const moves: PolicyMove[] = [];
  const pts = target.all;
  for (let i = 1; i < pts.length; i++) {
    const delta = Math.round((pts[i].value - pts[i - 1].value) * 10000) / 10000;
    if (delta !== 0) moves.push({ date: pts[i].date, kind: delta > 0 ? "hike" : "cut", delta });
  }
  return moves;
}

/** date(YYYY-MM-DD) 이전(포함) 마지막 정책 결정. 없으면 null. */
export function lastPolicyMoveAt(moves: PolicyMove[], date: string): LastPolicyMove {
  let last: PolicyMove | null = null;
  for (const m of moves) {
    if (m.date > date) break;
    last = m;
  }
  return { lastMove: last?.kind ?? null, lastMoveDate: last?.date ?? null };
}

/**
 * 1982-09~2008-12의 단일 목표금리(DFEDTAR)와 그 이후 목표 레인지 상단(DFEDTARU)을 하나로 잇는다.
 * DFEDTARU가 시작되는 날 이전까지만 DFEDTAR를 쓴다 (2008-12-16 1.00 → 0.25 인하가 이음매에서 자연스럽게 잡힘).
 */
export function joinPolicyTargets(legacy: { date: string; value: number }[], upper: { date: string; value: number }[]) {
  const firstUpper = upper[0]?.date;
  return [...legacy.filter((p) => !firstUpper || p.date < firstUpper), ...upper];
}

/**
 * 잔 조정 걸러내기. 1980년대 연준은 목표금리를 0.0625~0.125%p씩 오르내리며 미세 조정해서,
 * 그대로 쓰면 인상/인하 방향이 몇 달마다 뒤집혀 순환이 어지럽게 나온다.
 * 반대 방향 결정은 누적 minReversal(%p, 기본은 1990년 이전 0.5 / 이후 0.25) 이상이 되었을 때만 방향 전환으로 인정한다
 * (같은 방향 결정은 그대로 통과, 0.25%p 단위인 오늘날 결정은 영향 없음).
 */
/** 1990년 이전은 미세 조정이 잦아 0.5%p, 이후(0.25%p 단위 결정이 정착)는 0.25%p */
export const defaultMinReversal = (date: string) => (date < "1990-01-01" ? 0.5 : 0.25);

export function filterPolicyMoves(
  moves: PolicyMove[],
  minReversal: number | ((date: string) => number) = defaultMinReversal,
): PolicyMove[] {
  const threshold = (d: string) => (typeof minReversal === "number" ? minReversal : minReversal(d));
  const out: PolicyMove[] = [];
  let dir: PolicyMoveKind | null = null;
  let counter = 0;
  for (const m of moves) {
    if (dir === null || m.kind === dir) {
      out.push(m);
      dir = m.kind;
      counter = 0;
      continue;
    }
    counter += Math.abs(m.delta);
    if (counter >= threshold(m.date) - 1e-9) {
      out.push({ ...m, delta: m.kind === "hike" ? counter : -counter });
      dir = m.kind;
      counter = 0;
    }
  }
  return out;
}
