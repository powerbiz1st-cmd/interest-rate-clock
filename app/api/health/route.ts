import { NextResponse } from "next/server";
import { getRedisClient } from "@/lib/redis/client";
import { getCachedRateClock } from "@/lib/redis/cache";

const FRESHNESS_LIMIT_MS = 24 * 60 * 60 * 1000;

/** SPEC.md 10.3절: Redis 연결 상태 + 마지막 성공 갱신 시각(24시간 이내)을 기준으로 200/503을 반환한다. */
export async function GET() {
  let redisOk = false;
  try {
    const pong = await getRedisClient().ping();
    redisOk = pong === "PONG";
  } catch {
    redisOk = false;
  }

  const cached = await getCachedRateClock().catch(() => null);
  const lastRefreshedAt = cached?.dataFreshness.lastRefreshedAt ?? null;
  const isFresh = lastRefreshedAt
    ? Date.now() - new Date(lastRefreshedAt).getTime() <= FRESHNESS_LIMIT_MS
    : false;

  const healthy = redisOk && isFresh;

  return NextResponse.json(
    {
      status: healthy ? "ok" : "unhealthy",
      redis: redisOk ? "connected" : "disconnected",
      lastRefreshedAt,
      isFresh,
    },
    { status: healthy ? 200 : 503 },
  );
}
