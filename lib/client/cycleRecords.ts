import type { CachedRateClockResult } from "@/lib/rate-clock/model";
import type { CycleRecord } from "@/lib/rate-clock/cycleHistory";
import type { CyclePathPoint, CycleSignal } from "@/lib/rate-clock/cyclePath";
import { cyclePathFromResult } from "@/lib/rate-clock/cyclePath";
import { zoneForAngle, type CycleZone } from "@/lib/rate-clock/cycleZones";

/** 홈 사이클 탐색과 차트 구간 표시가 함께 쓰는 "사이클 하나" 데이터 */
export type ViewPoint = CyclePathPoint & { rate?: number; levelScore?: number };

export interface ViewRecord {
  id: string;
  start: string;
  end: string | null;
  months: number;
  laps: number;
  peakRate?: number;
  lowRate?: number;
  points: ViewPoint[];
  signals: CycleSignal[];
  /** 사이클 끝 무렵 침체 기간 (타임라인 음영) */
  recessionMonths: number;
}

function sweepLaps(points: { angle: number }[]) {
  let s = 0;
  for (let i = 1; i < points.length; i++) s += (points[i].angle - points[i - 1].angle + 360) % 360;
  return Math.round((s / 360) * 100) / 100;
}

export function monthsBetween(a: string, b: string) {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return (by - ay) * 12 + (bm - am) + 1;
}

/** 끝난 사이클(API) + 진행 중 사이클(홈 데이터)을 시간 순서로 */
export function buildViewRecords(data: CachedRateClockResult, past: CycleRecord[]): ViewRecord[] {
  const recessions = data.cycleContext.completedCycles;
  const pastRecords: ViewRecord[] = past.map((c) => {
    const rec = recessions.find((r) => r.trough === c.end);
    return { ...c, recessionMonths: rec ? monthsBetween(rec.peak, rec.trough) : 0 };
  });

  const path = cyclePathFromResult(data.trajectory, {
    asOf: data.asOf,
    levelScore: data.levelScore,
    delta6m: data.direction.delta6m,
    ...data.policyMove,
  });
  const traj = data.trajectory;
  const current: ViewRecord = {
    id: "current",
    start: traj[0]?.date ?? data.asOf.slice(0, 7),
    end: null,
    months: path.points.length,
    laps: sweepLaps(path.points),
    peakRate: Math.max(...traj.map((t) => t.rate ?? 0), data.policyRate.current),
    lowRate: Math.min(...traj.map((t) => t.rate ?? Infinity), data.policyRate.current),
    points: path.points.map((p, i) => ({
      ...p,
      rate: i < traj.length ? traj[i].rate : data.policyRate.current,
      levelScore: i < traj.length ? traj[i].levelScore : data.levelScore,
    })),
    signals: path.signals,
    recessionMonths: 0,
  };
  return [...pastRecords, current];
}

export interface MonthRef {
  record: ViewRecord;
  index: number;
}

/** YYYY-MM → 그 달이 속한 사이클과 위치. 사이클 경계 달은 뒤 사이클(새로 시작한 쪽)이 차지. */
export function indexByMonth(records: ViewRecord[]): Map<string, MonthRef> {
  const map = new Map<string, MonthRef>();
  for (const record of records) {
    record.points.forEach((p, index) => map.set(p.date, { record, index }));
  }
  return map;
}

export interface ZoneSpan {
  zone: CycleZone;
  from: string; // YYYY-MM (포함)
  to: string; // YYYY-MM (포함)
}

/** 월별 구간을 이어진 덩어리로 묶는다 (차트 배경 음영용) */
export function zoneSpans(map: Map<string, MonthRef>): ZoneSpan[] {
  const months = [...map.keys()].sort();
  const spans: ZoneSpan[] = [];
  for (const m of months) {
    const ref = map.get(m)!;
    const zone = zoneForAngle(ref.record.points[ref.index].angle);
    const last = spans[spans.length - 1];
    if (last && last.zone.key === zone.key && monthsBetween(last.to, m) === 2) last.to = m;
    else spans.push({ zone, from: m, to: m });
  }
  return spans;
}
