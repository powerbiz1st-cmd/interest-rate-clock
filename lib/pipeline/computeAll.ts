import { RateSeries } from "@/lib/fred/series";
import type { CachedRateClockResult } from "@/lib/rate-clock/model";
import { computeRateClockResult } from "@/lib/rate-clock/compute";
import { extractPeakTroughPairs } from "@/lib/rate-clock/cycles";
import { buildHistoryResponse, type HistoryRange, type HistoryResponse } from "@/lib/rate-clock/history";
import { buildTrajectory } from "@/lib/rate-clock/trajectory";
import { extractPolicyMoves, filterPolicyMoves, joinPolicyTargets, lastPolicyMoveAt } from "@/lib/rate-clock/policyMoves";
import { buildCycleHistory, type CycleRecord } from "@/lib/rate-clock/cycleHistory";
import { cyclePathFromResult } from "@/lib/rate-clock/cyclePath";
import { zoneForAngle, type ZoneKey } from "@/lib/rate-clock/cycleZones";
import { computeAssetStats, type AssetStats } from "@/lib/rate-clock/assetStats";
import { computeIndicators, type Indicators } from "@/lib/rate-clock/indicators";
import { addMonths } from "@/lib/rate-clock/monthly";
import { buildFeedItems, renderRss } from "@/lib/rate-clock/feed";
import { buildKoreaSnapshot, type KoreaSnapshot } from "@/lib/korea/koreaClock";
import type { Sources } from "./sources";

export const HISTORY_RANGES: HistoryRange[] = ["cycle", "10y", "all"];
export const SITE_URL = process.env.SITE_URL ?? "https://powerbiz1st-cmd.github.io/interest-rate-clock";

export interface Snapshot {
  rateClock: CachedRateClockResult;
  histories: Record<HistoryRange, HistoryResponse>;
  cycles: CycleRecord[];
  korea: KoreaSnapshot;
  assets: AssetStats;
  indicators: Indicators;
  feedXml: string;
}

/** 원자료 → 화면에 필요한 모든 결과. Redis 갱신(/api/refresh)과 정적 스냅샷(scripts/snapshot.ts)이 함께 쓴다. */
export function computeAll(src: Sources, now: Date): Snapshot {
  const f = src.fred;
  const dff = new RateSeries(f.DFF);
  const dfedtarl = new RateSeries(f.DFEDTARL);
  const dfedtaru = new RateSeries(f.DFEDTARU);
  // CPILFESL은 YoY %가 아니라 지수 값이므로 직접 12개월 전 대비 변화율로 변환한다.
  const cpi = new RateSeries(f.CPILFESL).toYoY();
  const asOfDate = dff.latest().date;

  const result = computeRateClockResult({ dff, dfedtarl, dfedtaru, usrec: src.usrec, cpi, asOfDate });
  const { completedCycles, incompleteCycle } = extractPeakTroughPairs(src.usrec);
  // 1982~2008 단일 목표금리 + 2008-12 이후 목표 레인지 상단을 이어 정책 결정(인상/인하)을 추출
  const policyMoves = filterPolicyMoves(extractPolicyMoves(new RateSeries(joinPolicyTargets(f.DFEDTAR, f.DFEDTARU))));
  const trajectory = buildTrajectory(dff, completedCycles, incompleteCycle, asOfDate, policyMoves);

  const rateClock: CachedRateClockResult = {
    ...result,
    dataFreshness: { lastRefreshedAt: now.toISOString(), isStale: false },
    trajectory,
    policyMove: lastPolicyMoveAt(policyMoves, asOfDate),
    recentMoves: policyMoves.filter((m) => m.date >= "2015-01-01").slice(-12),
  };

  const histories = Object.fromEntries(
    HISTORY_RANGES.map((range) => [
      range,
      buildHistoryResponse(range, { dff, cpi, usrec: src.usrec, completedCycles, incompleteCycle, asOfDate }),
    ]),
  ) as Record<HistoryRange, HistoryResponse>;

  const cycles = buildCycleHistory({ dff, completedCycles, policyMoves, asOfDate });

  // 미국: 달마다 금리시계 구간 (끝난 사이클 + 진행 중 사이클) → 자산 성과 검증
  const current = cyclePathFromResult(trajectory, {
    asOf: asOfDate,
    levelScore: result.levelScore,
    delta6m: result.direction.delta6m,
    ...rateClock.policyMove,
  });
  const zoneByMonth = new Map<string, ZoneKey>();
  for (const c of cycles) for (const p of c.points) zoneByMonth.set(p.date, zoneForAngle(p.angle).key);
  for (const p of current.points) zoneByMonth.set(p.date, zoneForAngle(p.angle).key);
  const assets = computeAssetStats(
    zoneByMonth,
    {
      tb3ms: new RateSeries(f.TB3MS),
      dgs10: new RateSeries(f.DGS10),
      houses: new RateSeries(f.CSUSHPINSA),
      nasdaq: new RateSeries(f.NASDAQCOM),
    },
    addMonths(asOfDate.slice(0, 7), -1), // 이번 달은 아직 끝나지 않았으니 지난달까지
  );

  const indicators = computeIndicators({
    t10y2y: new RateSeries(f.T10Y2Y),
    unrate: new RateSeries(f.UNRATE),
    m2: new RateSeries(f.M2SL),
  });

  const today = now.toISOString().slice(0, 10);
  const korea = buildKoreaSnapshot(src.bok.changes, today, src.bok.source);
  const krCurrent = korea.cycles[korea.cycles.length - 1];

  const upper = new RateSeries(joinPolicyTargets(f.DFEDTAR, f.DFEDTARU));
  const feedXml = renderRss(
    buildFeedItems({
      siteUrl: SITE_URL,
      usMoves: policyMoves,
      usTargetAt: (d) => {
        try {
          return upper.valueAt(d);
        } catch {
          return null;
        }
      },
      krChanges: korea.changes,
      usPath: current.points,
      krPath: krCurrent.points,
      usSignals: current.signals,
      krSignals: krCurrent.signals,
      since: "2020-01-01",
    }).slice(0, 40),
    SITE_URL,
    now,
  );

  return { rateClock, histories, cycles, korea, assets, indicators, feedXml };
}
