import { buildCyclePath, type CycleSignal } from "@/lib/rate-clock/cyclePath";
import type { CycleHistoryPoint } from "@/lib/rate-clock/cycleHistory";
import { lastPolicyMoveAt, type PolicyMove } from "@/lib/rate-clock/policyMoves";
import { addMonths, enumerateMonths } from "@/lib/rate-clock/monthly";

/**
 * 한국은행 기준금리 금리시계.
 *
 * 미국은 NBER 경기침체로 사이클을 나누지만, 한국은 공식 경기순환 판정이 늦게 발표되고 FRED의
 * OECD 침체 지표도 2022년에 끊겼다. 그래서 한국은 "금리 사이클" 자체로 나눈다:
 * 인하가 이어지다 첫 인상이 나오기 직전의 마지막 인하(= 금리 저점, 달걀의 D)부터 다음 저점까지.
 * 위치 계산(인상기/인하기 + 레벨, 한 방향 순환, 역행 신호)은 미국과 같은 cyclePath를 쓴다.
 *
 * 레벨: 끝난 사이클은 시작 저점→고점→끝 저점 구간별 상대 위치(회고), 진행 중인 사이클은 직전 3개 사이클과
 * 지금까지의 범위 대비 (미국 SPEC 레벨 스코어와 같은 생각).
 */

export interface BokChange {
  date: string; // YYYY-MM-DD
  rate: number;
}

export interface KoreaCycle {
  id: string;
  start: string;
  end: string | null;
  months: number;
  laps: number;
  peakRate: number;
  lowRate: number;
  points: CycleHistoryPoint[];
  signals: CycleSignal[];
}

export interface KoreaSnapshot {
  asOf: string; // YYYY-MM-DD
  source: "ecos" | "bok-table";
  rate: number;
  levelScore: number;
  lastChange: { date: string; rate: number; delta: number } | null;
  cycles: KoreaCycle[]; // 시간 순, 마지막이 진행 중
  monthly: { date: string; rate: number }[];
  changes: BokChange[];
}

const RECENT_CYCLES = 3;

export function bokMoves(changes: BokChange[]): PolicyMove[] {
  const moves: PolicyMove[] = [];
  for (let i = 1; i < changes.length; i++) {
    const delta = Math.round((changes[i].rate - changes[i - 1].rate) * 10000) / 10000;
    if (delta !== 0) moves.push({ date: changes[i].date, kind: delta > 0 ? "hike" : "cut", delta });
  }
  return moves;
}

/** 금리 저점(인상 직전 마지막 인하)의 달 목록. 첫 달(데이터 시작)도 시작점으로 포함. */
export function koreaCycleStarts(changes: BokChange[]): string[] {
  const starts = [changes[0].date.slice(0, 7)];
  let lastCut: PolicyMove | null = null;
  let prev: PolicyMove["kind"] | null = null;
  for (const m of bokMoves(changes)) {
    if (m.kind === "hike" && prev === "cut" && lastCut) starts.push(lastCut.date.slice(0, 7));
    if (m.kind === "cut") lastCut = m;
    prev = m.kind;
  }
  return starts;
}

/** 그 달 말일에 적용 중인 기준금리 */
function rateAtMonthEnd(changes: BokChange[], month: string): number {
  const cutoff = `${addMonths(month, 1)}-01`;
  let r = changes[0].rate;
  for (const c of changes) {
    if (c.date >= cutoff) break;
    r = c.rate;
  }
  return r;
}

export function buildKoreaSnapshot(changes: BokChange[], asOfDate: string, source: KoreaSnapshot["source"]): KoreaSnapshot {
  const sorted = [...changes].sort((a, b) => a.date.localeCompare(b.date));
  const asOfMonth = asOfDate.slice(0, 7);
  const moves = bokMoves(sorted);
  const starts = koreaCycleStarts(sorted).filter((s) => s <= asOfMonth);
  const allMonths = enumerateMonths(sorted[0].date.slice(0, 7), asOfMonth);
  const rateOf = new Map(allMonths.map((m) => [m, rateAtMonthEnd(sorted, m)]));

  const cycles: KoreaCycle[] = starts.map((start, i) => {
    const end = starts[i + 1] ?? null;
    const months = enumerateMonths(start, end ?? asOfMonth);
    const rates = months.map((m) => rateOf.get(m)!);

    // 레벨 기준 범위
    const peakIdx = rates.indexOf(Math.max(...rates));
    const levelAt = (k: number): number => {
      let lo: number;
      let hi: number;
      if (end !== null) {
        // 끝난 사이클: 고점 전에는 시작 저점~고점, 고점 뒤에는 고점~끝 저점 기준 (D→A→D 한 바퀴)
        hi = rates[peakIdx];
        lo = k <= peakIdx ? rates[0] : rates[rates.length - 1];
      } else {
        const ref = starts.slice(Math.max(0, i - RECENT_CYCLES), i);
        const refMonths = ref.length ? enumerateMonths(ref[0], start) : [];
        const pool = [...refMonths.map((m) => rateOf.get(m)!), ...rates.slice(0, k + 1)];
        lo = Math.min(...pool);
        hi = Math.max(...pool);
      }
      return hi === lo ? 50 : Math.round(((rates[k] - lo) / (hi - lo)) * 100);
    };

    const inputs = months.map((m, k) => {
      const sixAgo = rateOf.get(addMonths(m, -6)) ?? rates[0];
      // 그 달 말까지의 마지막 결정 ("YYYY-MM-31"은 그 달 모든 날짜보다 크다)
      const last = lastPolicyMoveAt(moves, `${m}-31`);
      // 사이클 첫 달(저점)은 그 달의 인하로 시작 → 인하기 끝(D)에 놓인다
      return {
        date: m,
        levelScore: levelAt(k),
        delta6m: (rates[k] - sixAgo) / 6,
        rate: rates[k],
        lastMove: last.lastMove,
        lastMoveDate: last.lastMoveDate,
      };
    });
    const { points, signals } = buildCyclePath(inputs, { startAtTrough: true });
    let sweep = 0;
    for (let k = 1; k < points.length; k++) sweep += (points[k].angle - points[k - 1].angle + 360) % 360;

    return {
      id: `kr-${start}`,
      start,
      end,
      months: months.length,
      laps: Math.round((sweep / 360) * 100) / 100,
      peakRate: Math.max(...rates),
      lowRate: Math.min(...rates),
      points: points.map((p, k) => ({
        ...p,
        angle: Math.round(p.angle * 10) / 10,
        progress: Math.round(p.progress * 1000) / 1000,
        levelScore: inputs[k].levelScore,
        rate: rates[k],
      })),
      signals,
    };
  });

  const last = moves[moves.length - 1];
  const current = cycles[cycles.length - 1];
  return {
    asOf: asOfDate,
    source,
    rate: sorted[sorted.length - 1].rate,
    levelScore: current.points[current.points.length - 1].levelScore,
    lastChange: last ? { date: last.date, rate: sorted.find((c) => c.date === last.date)!.rate, delta: last.delta } : null,
    cycles,
    monthly: allMonths.map((m) => ({ date: m, rate: rateOf.get(m)! })),
    changes: sorted,
  };
}
