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
