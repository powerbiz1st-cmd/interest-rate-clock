import { describe, expect, it } from "vitest";
import { RateSeries } from "@/lib/fred/series";
import { computeRateClockResult } from "@/lib/rate-clock/compute";
import { findForbiddenPhrases } from "@/lib/rate-clock/complianceGuard";
import { DISCLAIMER_TEXT } from "@/lib/rate-clock/model";
import dffFixture from "@/tests/fixtures/dff_level_score_sample.json";
import usrecFixture from "@/tests/fixtures/usrec_2000_2026.json";
import dfedtarlFixture from "@/tests/fixtures/dfedtarl_sample.json";
import dfedtaruFixture from "@/tests/fixtures/dfedtaru_sample.json";
import cpiFixture from "@/tests/fixtures/cpi_sample_for_compute.json";

describe("computeRateClockResult", () => {
  it("SPEC.md 6절 데이터 모델 형태로 2023-08-15 기준 결과를 산출한다", () => {
    const result = computeRateClockResult({
      dff: new RateSeries(dffFixture),
      dfedtarl: new RateSeries(dfedtarlFixture),
      dfedtaru: new RateSeries(dfedtaruFixture),
      usrec: usrecFixture as { date: string; value: 0 | 1 }[],
      cpi: new RateSeries(cpiFixture),
      asOfDate: "2023-08-15",
    });

    expect(result.asOf).toBe("2023-08-15");
    expect(result.policyRate.current).toBeCloseTo(5.33, 5);
    expect(result.policyRate.targetRangeLower).toBe(5.25);
    expect(result.policyRate.targetRangeUpper).toBe(5.5);
    expect(result.levelScore).toBeGreaterThanOrEqual(90);
    expect(result.direction.direction).toBe("up");
    expect(result.cpi.trend).toBe("down");
    expect(result.disclaimer).toBe(DISCLAIMER_TEXT);
    expect(result.cycleContext.completedCycles.length).toBeGreaterThan(0);

    // SPEC.md 1.2절: 어떤 결과 조합에서도 예측성 문구가 섞이면 안 된다.
    expect(findForbiddenPhrases(result.summaryText)).toEqual([]);
    expect(findForbiddenPhrases(result.disclaimer)).toEqual([]);
  });
});
