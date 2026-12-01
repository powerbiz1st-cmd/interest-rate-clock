import type { RateSeries } from "@/lib/fred/series";
import { addMonths, monthEnd, monthlyAverage } from "./monthly";
import { CYCLE_ZONES, type AssetKey, type ZoneKey } from "./cycleZones";

/**
 * 자산 가이드 검증: 과거에 금리시계가 각 구간을 가리키던 달에 자산들이 실제로 얼마나 벌었는지.
 *
 * 월 수익률(%) 대용 지표 — 모두 FRED 공개 데이터:
 *  - 예금   : 3개월 미 국채 금리(TB3MS) / 12        (단기 예금 금리 대용)
 *  - 채권   : 10년 국채 금리(DGS10)로 추정한 총수익 = 직전 달 금리/12 − 듀레이션(8) × 금리 변화
 *  - 부동산 : 케이스-실러 전국 주택가격지수(CSUSHPINSA) 월 변화율 (1987~)
 *  - 주식   : 나스닥 종합지수(NASDAQCOM) 월말 변화율 (S&P500은 FRED에 최근 10년만 있어 대신 사용)
 * 배당·세금·수수료는 빠져 있고, 과거 성과가 앞으로를 보장하지 않는다.
 */

export const BOND_DURATION = 8;

export interface AssetSeries {
  tb3ms: RateSeries;
  dgs10: RateSeries;
  houses: RateSeries;
  nasdaq: RateSeries;
}

export interface AssetStat {
  /** 연환산 수익률 % (월평균 수익률을 12번 복리) */
  annual: number;
  months: number;
  /** 플러스였던 달의 비율 % */
  winRate: number;
}

export interface AssetStats {
  from: string;
  to: string;
  zones: Record<ZoneKey, Record<AssetKey, AssetStat | null>>;
  /** 구간별 연환산 수익률이 가장 높았던 자산 */
  best: Record<ZoneKey, AssetKey | null>;
}

const ASSET_KEYS: AssetKey[] = ["deposit", "bond", "realEstate", "stock"];

/** 그 달(m) 한 달 동안의 자산별 수익률 %. 데이터가 없으면 null. */
export function monthlyReturns(s: AssetSeries, m: string): Record<AssetKey, number | null> {
  const prev = addMonths(m, -1);
  const safe = (f: () => number) => {
    try {
      const v = f();
      return Number.isFinite(v) ? v : null;
    } catch {
      return null;
    }
  };
  return {
    deposit: safe(() => monthlyAverage(s.tb3ms, m) / 12),
    bond: safe(() => {
      const y0 = monthEnd(s.dgs10, prev);
      const y1 = monthEnd(s.dgs10, m);
      return y0 / 12 - BOND_DURATION * (y1 - y0);
    }),
    realEstate: safe(() => {
      const has = (mm: string) => s.houses.all.some((p) => p.date.startsWith(mm));
      if (!has(m) || !has(prev)) throw new Error("no data");
      return (monthEnd(s.houses, m) / monthEnd(s.houses, prev) - 1) * 100;
    }),
    stock: safe(() => {
      if (s.nasdaq.all[0].date > `${prev}-28`) throw new Error("no data");
      return (monthEnd(s.nasdaq, m) / monthEnd(s.nasdaq, prev) - 1) * 100;
    }),
  };
}

export function computeAssetStats(zoneByMonth: Map<string, ZoneKey>, s: AssetSeries, lastFullMonth: string): AssetStats {
  const buckets = new Map<string, number[]>();
  const months = [...zoneByMonth.keys()].filter((m) => m <= lastFullMonth).sort();
  for (const m of months) {
    const z = zoneByMonth.get(m)!;
    const r = monthlyReturns(s, m);
    for (const a of ASSET_KEYS) {
      const v = r[a];
      if (v === null) continue;
      const k = `${z}:${a}`;
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k)!.push(v);
    }
  }

  const zones = {} as AssetStats["zones"];
  const best = {} as AssetStats["best"];
  for (const z of CYCLE_ZONES) {
    zones[z.key] = {} as Record<AssetKey, AssetStat | null>;
    let top: { a: AssetKey; v: number } | null = null;
    for (const a of ASSET_KEYS) {
      const vals = buckets.get(`${z.key}:${a}`) ?? [];
      if (vals.length < 6) {
        zones[z.key][a] = null; // 표본이 너무 적으면 보여주지 않음
        continue;
      }
      const mean = vals.reduce((x, y) => x + y, 0) / vals.length;
      const annual = ((1 + mean / 100) ** 12 - 1) * 100;
      zones[z.key][a] = {
        annual: Math.round(annual * 10) / 10,
        months: vals.length,
        winRate: Math.round((vals.filter((v) => v > 0).length / vals.length) * 100),
      };
      if (!top || annual > top.v) top = { a, v: annual };
    }
    best[z.key] = top?.a ?? null;
  }
  return { from: months[0] ?? "", to: months.filter((m) => m <= lastFullMonth).at(-1) ?? "", zones, best };
}
