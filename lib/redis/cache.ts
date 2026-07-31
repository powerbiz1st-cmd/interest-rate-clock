import { getRedisClient } from "./client";
import type { CachedRateClockResult } from "@/lib/rate-clock/model";
import type { HistoryResponse, HistoryRange } from "@/lib/rate-clock/history";

const LATEST_KEY = "rate-clock:latest";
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
