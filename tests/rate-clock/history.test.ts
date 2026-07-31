import { describe, expect, it } from "vitest";
import { RateSeries } from "@/lib/fred/series";
import { buildHistoryResponse } from "@/lib/rate-clock/history";
import { extractPeakTroughPairs } from "@/lib/rate-clock/cycles";
import dffFixture from "@/tests/fixtures/dff_level_score_sample.json";
import usrecFixture from "@/tests/fixtures/usrec_2000_2026.json";
import cpiFixture from "@/tests/fixtures/cpi_sample_for_compute.json";

describe("buildHistoryResponse", () => {
  const dff = new RateSeries(dffFixture);
  const cpi = new RateSeries(cpiFixture);
  const usrec = usrecFixture as { date: string; value: 0 | 1 }[];
  const { completedCycles, incompleteCycle } = extractPeakTroughPairs(usrec);

  it("range=cycle은 현재 미완결 사이클의 peak(2020-04) 이후 데이터만 포함한다", () => {
    const result = buildHistoryResponse("cycle", {
      dff,
      cpi,
      usrec,
      completedCycles,
      incompleteCycle,
      asOfDate: "2023-08-15",
    });

    expect(result.policyRate.every((p) => p.date >= "2020-04-01")).toBe(true);
    expect(result.policyRate.some((p) => p.date === "2022-06-01")).toBe(true);
  });

  it("range=10y는 asOfDate 기준 최근 10년 데이터만 포함한다", () => {
    const result = buildHistoryResponse("10y", {
      dff,
      cpi,
      usrec,
      completedCycles,
      incompleteCycle,
      asOfDate: "2023-08-15",
    });

    expect(result.policyRate.every((p) => p.date >= "2013-08-15")).toBe(true);
    expect(result.policyRate.some((p) => p.date === "2008-01-01")).toBe(false);
  });

  it("range=all은 전체 데이터를 주 단위로 다운샘플링한다", () => {
    const result = buildHistoryResponse("all", {
      dff,
      cpi,
      usrec,
      completedCycles,
      incompleteCycle,
      asOfDate: "2023-08-15",
    });

    expect(result.policyRate.length).toBeLessThanOrEqual(dff.all.length);
    expect(result.policyRate.length).toBeGreaterThan(0);
    expect(result.recessionPeriods.length).toBeGreaterThan(0);
  });
});
