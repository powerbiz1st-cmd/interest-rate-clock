import { describe, expect, it } from "vitest";
import { RateSeries } from "@/lib/fred/series";
import { computeAssetStats, monthlyReturns, BOND_DURATION } from "@/lib/rate-clock/assetStats";
import type { ZoneKey } from "@/lib/rate-clock/cycleZones";
import { enumerateMonths } from "@/lib/rate-clock/monthly";

const months = enumerateMonths("2000-01", "2001-12");
const series = (f: (i: number) => number) => new RateSeries(months.map((m, i) => ({ date: `${m}-15`, value: f(i) })));

const s = {
  tb3ms: series(() => 6), // 연 6% → 월 0.5%
  dgs10: series((i) => 5 - i * 0.01), // 금리가 매달 0.01%p 하락
  houses: series((i) => 100 * 1.01 ** i), // 매달 +1%
  nasdaq: series((i) => 1000 * (i % 2 === 0 ? 1 : 1.1)), // 오르락내리락
};

describe("monthlyReturns", () => {
  it("예금·채권·부동산·주식의 한 달 수익률을 계산한다", () => {
    const r = monthlyReturns(s, "2000-06");
    expect(r.deposit).toBeCloseTo(0.5);
    // 직전 달 금리 4.96%/12 + 듀레이션 × 0.01%p 하락
    expect(r.bond).toBeCloseTo(4.96 / 12 + BOND_DURATION * 0.01, 5);
    expect(r.realEstate).toBeCloseTo(1, 5);
    expect(r.stock).toBeCloseTo(10, 5); // 5월 1000 → 6월 1100
  });

  it("데이터가 없는 달은 null", () => {
    expect(monthlyReturns(s, "1999-06").stock).toBeNull();
  });
});

describe("computeAssetStats", () => {
  it("구간별로 연환산 수익률·표본 수·상승 비율을 내고, 표본이 적으면 비운다", () => {
    const zones = new Map<string, ZoneKey>();
    months.slice(1, 13).forEach((m) => zones.set(m, "AB"));
    months.slice(13, 16).forEach((m) => zones.set(m, "CD")); // 3개월뿐 → 표본 부족
    const st = computeAssetStats(zones, s, "2001-12");
    expect(st.zones.AB.deposit!.months).toBe(12);
    expect(st.zones.AB.deposit!.annual).toBeCloseTo(((1.005) ** 12 - 1) * 100, 0);
    expect(st.zones.AB.realEstate!.winRate).toBe(100);
    expect(st.zones.CD.deposit).toBeNull();
    expect(st.best.AB).toBe("realEstate");
  });
});
