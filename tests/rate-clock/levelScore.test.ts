import { describe, expect, it, vi } from "vitest";
import { RateSeries } from "@/lib/fred/series";
import { extractPeakTroughPairs } from "@/lib/rate-clock/cycles";
import { computeLevelScore } from "@/lib/rate-clock/levelScore";
import usrecFixture from "@/tests/fixtures/usrec_2000_2026.json";
import dffFixture from "@/tests/fixtures/dff_level_score_sample.json";

// SPEC.md 9.3절 — 레벨 스코어 테스트
// get_rate_min_max의 구간 정의(완결 사이클의 peak~다음peak 전체)와 완결 사이클
// 범위(2000년 이후 3개, 1990-91 제외)는 사용자와 논의해 확정했다.
// (PROGRESS.md "가정 및 결정 로그" 참조)

describe("computeLevelScore", () => {
  const series = new RateSeries(dffFixture);
  const { completedCycles, incompleteCycle } = extractPeakTroughPairs(
    usrecFixture as { date: string; value: 0 | 1 }[],
  );

  it("테스트 케이스 1: 2020-04(제로금리 도달 직후) → level_score ≈ 0 (±3)", () => {
    const result = computeLevelScore(series, completedCycles, incompleteCycle, "2020-04-15");
    expect(result.levelScore).toBeGreaterThanOrEqual(0);
    expect(result.levelScore).toBeLessThanOrEqual(3);
  });

  it("테스트 케이스 2: 2023-08(긴축 사이클 고점, DFF≈5.33) → level_score 90~100", () => {
    const result = computeLevelScore(series, completedCycles, incompleteCycle, "2023-08-15");
    expect(result.levelScore).toBeGreaterThanOrEqual(90);
    expect(result.levelScore).toBeLessThanOrEqual(100);
  });

  it("테스트 케이스 3: final_range_max === final_range_min이면 50으로 고정하고 경고 로그를 남긴다", () => {
    const flatSeries = new RateSeries([{ date: "2020-01-01", value: 1.0 }]);
    const singleCycle = [{ peak: "2020-01", trough: "2020-01" }];
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = computeLevelScore(flatSeries, singleCycle, null, "2020-01-15");

    expect(result.levelScore).toBe(50);
    expect(result.rangeCollapsed).toBe(true);
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });
});
