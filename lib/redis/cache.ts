import { getRedisClient } from "./client";
import type { CachedRateClockResult } from "@/lib/rate-clock/model";
import type { HistoryResponse, HistoryRange } from "@/lib/rate-clock/history";
import type { CycleRecord } from "@/lib/rate-clock/cycleHistory";

const LATEST_KEY = "rate-clock:latest";
const CYCLES_KEY = "rate-clock:cycles";
const historyKey = (range: HistoryRange) => `rate-clock:history:${range}`;

export async function getCachedRateClock(): Promise<CachedRateClockResult | null> {
  const raw = await getRedisClient().get(LATEST_KEY);
  return raw ? (JSON.parse(raw) as CachedRateClockResult) : null;
}

export async function setCachedRateClock(data: CachedRateClockResult): Promise<void> {
  await getRedisClient().set(LATEST_KEY, JSON.stringify(data));
}

export async function getCachedHistory(range: HistoryRange): Promise<HistoryResponse | null> {
  const raw = await getRedisClient().get(historyKey(range));
  return raw ? (JSON.parse(raw) as HistoryResponse) : null;
}

export async function setCachedHistory(range: HistoryRange, data: HistoryResponse): Promise<void> {
  await getRedisClient().set(historyKey(range), JSON.stringify(data));
}

export async function getCachedCycles(): Promise<CycleRecord[] | null> {
  const raw = await getRedisClient().get(CYCLES_KEY);
  return raw ? (JSON.parse(raw) as CycleRecord[]) : null;
}

export async function setCachedCycles(data: CycleRecord[]): Promise<void> {
  await getRedisClient().set(CYCLES_KEY, JSON.stringify(data));
}

/** 한국 금리시계 · 자산 성과 · 보조 지표 · RSS 같은 추가 결과 */
export type ExtraKind = "korea" | "assets" | "indicators" | "feed";

export async function getCachedExtra<T>(kind: ExtraKind): Promise<T | null> {
  const raw = await getRedisClient().get(`rate-clock:${kind}`);
  return raw ? (JSON.parse(raw) as T) : null;
}

export async function setCachedExtra(kind: ExtraKind, data: unknown): Promise<void> {
  await getRedisClient().set(`rate-clock:${kind}`, JSON.stringify(data));
}
