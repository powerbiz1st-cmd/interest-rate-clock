import {
  getCachedRateClock,
  setCachedCycles,
  setCachedExtra,
  setCachedHistory,
  setCachedRateClock,
} from "@/lib/redis/cache";
import { fetchSources } from "@/lib/pipeline/sources";
import { computeAll, HISTORY_RANGES } from "@/lib/pipeline/computeAll";

export interface RefreshResult {
  success: boolean;
  asOf?: string;
  error?: string;
}

/**
 * SPEC.md 7절/10.2절: FRED(+한국은행)에서 원자료를 재시도/백오프와 함께 가져와 계산하고
 * Redis 캐시를 갱신한다. 계산은 정적 스냅샷과 같은 computeAll을 쓴다.
 * 실패 시 마지막 성공 캐시를 유지한 채 isStale:true로 표시하고 ERROR 레벨 구조화 로그를 남긴다 (SPEC.md 10.4절).
 */
export async function refreshRateClock(): Promise<RefreshResult> {
  try {
    const now = new Date();
    const snap = computeAll(await fetchSources(now.toISOString().slice(0, 10)), now);
    await setCachedRateClock(snap.rateClock);
    await setCachedCycles(snap.cycles);
    for (const range of HISTORY_RANGES) await setCachedHistory(range, snap.histories[range]);
    await setCachedExtra("korea", snap.korea);
    await setCachedExtra("assets", snap.assets);
    await setCachedExtra("indicators", snap.indicators);
    await setCachedExtra("feed", snap.feedXml);
    return { success: true, asOf: snap.rateClock.asOf };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(
      JSON.stringify({
        level: "ERROR",
        event: "rate_clock_refresh_failed",
        message,
        timestamp: new Date().toISOString(),
      }),
    );

    const existing = await getCachedRateClock();
    if (existing) {
      await setCachedRateClock({
        ...existing,
        dataFreshness: { ...existing.dataFreshness, isStale: true },
      });
    }

    return { success: false, error: message };
  }
}
