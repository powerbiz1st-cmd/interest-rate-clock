import { fetchCPILFESL, fetchDFEDTAR, fetchDFEDTARL, fetchDFEDTARU, fetchDFF, fetchUSREC } from "@/lib/fred/client";
import { fetchWithRetry } from "@/lib/fred/retry";
import { RateSeries } from "@/lib/fred/series";
import { getCachedRateClock, setCachedCycles, setCachedHistory, setCachedRateClock } from "@/lib/redis/cache";
import type { CachedRateClockResult } from "./model";
import { computeRateClockResult } from "./compute";
import { extractPeakTroughPairs } from "./cycles";
import { buildHistoryResponse, type HistoryRange } from "./history";
import { buildTrajectory } from "./trajectory";
import { extractPolicyMoves, filterPolicyMoves, joinPolicyTargets, lastPolicyMoveAt } from "./policyMoves";
import { buildCycleHistory } from "./cycleHistory";

const HISTORY_RANGES: HistoryRange[] = ["cycle", "10y", "all"];

export interface RefreshResult {
  success: boolean;
  asOf?: string;
  error?: string;
}

/**
 * SPEC.md 7절/10.2절: FRED에서 5개 시리즈를 재시도/백오프와 함께 가져와 계산하고
 * Redis 캐시를 갱신한다. 실패 시 마지막 성공 캐시를 유지한 채 isStale:true로 표시하고
 * ERROR 레벨 구조화 로그를 남긴다 (SPEC.md 10.4절).
 */
export async function refreshRateClock(): Promise<RefreshResult> {
  try {
    const [dffPoints, dfedtarlPoints, dfedtaruPoints, usrecPoints, cpiPoints, dfedtarPoints] = await Promise.all([
      fetchWithRetry(() => fetchDFF()),
      fetchWithRetry(() => fetchDFEDTARL()),
      fetchWithRetry(() => fetchDFEDTARU()),
      fetchWithRetry(() => fetchUSREC()),
      fetchWithRetry(() => fetchCPILFESL()),
      fetchWithRetry(() => fetchDFEDTAR()),
    ]);

    const dff = new RateSeries(dffPoints);
    const dfedtarl = new RateSeries(dfedtarlPoints);
    const dfedtaru = new RateSeries(dfedtaruPoints);
    // CPILFESL은 YoY %가 아니라 지수 값이므로 직접 12개월 전 대비 변화율로 변환한다.
    const cpi = new RateSeries(cpiPoints).toYoY();
    const asOfDate = dff.latest().date;

    const result = computeRateClockResult({
      dff,
      dfedtarl,
      dfedtaru,
      usrec: usrecPoints,
      cpi,
      asOfDate,
    });

    const { completedCycles, incompleteCycle } = extractPeakTroughPairs(usrecPoints);
    // 1982~2008 단일 목표금리 + 2008-12 이후 목표 레인지 상단을 이어 정책 결정(인상/인하)을 추출
    const policyMoves = filterPolicyMoves(extractPolicyMoves(new RateSeries(joinPolicyTargets(dfedtarPoints, dfedtaruPoints))));
    const trajectory = buildTrajectory(dff, completedCycles, incompleteCycle, asOfDate, policyMoves);

    const cached: CachedRateClockResult = {
      ...result,
      dataFreshness: { lastRefreshedAt: new Date().toISOString(), isStale: false },
      trajectory,
      policyMove: lastPolicyMoveAt(policyMoves, asOfDate),
    };
    await setCachedRateClock(cached);
    await setCachedCycles(buildCycleHistory({ dff, completedCycles, policyMoves, asOfDate }));

    for (const range of HISTORY_RANGES) {
      const history = buildHistoryResponse(range, {
        dff,
        cpi,
        usrec: usrecPoints,
        completedCycles,
        incompleteCycle,
        asOfDate,
      });
      await setCachedHistory(range, history);
    }

    return { success: true, asOf: asOfDate };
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
