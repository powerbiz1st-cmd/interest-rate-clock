import { describe, expect, it } from "vitest";
import { RateSeries } from "@/lib/fred/series";
import { computeDirection } from "@/lib/rate-clock/direction";
import { computeCautionFlag, computeCpiTrend } from "@/lib/rate-clock/cpi";
import dffFixture from "@/tests/fixtures/dff_2024h2_sample.json";
import cpiFixture from "@/tests/fixtures/cpi_2024h2_sample.json";

// SPEC.md 9.5절 — CPI 보조 신호 테스트
// 2024년 하반기: 금리 인하 시작(direction=down) + 근원CPI 둔화(cpi_trend=down)
// → 두 신호가 같은 방향이므로 caution_flag는 발생하지 않아야 한다.

describe("CPI 보조 신호", () => {
  it("direction=down, cpi_trend=down이면 caution_flag는 null이다", () => {
    const dffSeries = new RateSeries(dffFixture);
    const cpiSeries = new RateSeries(cpiFixture);
    const asOfDate = "2024-12-15";

    const { direction } = computeDirection(dffSeries, asOfDate);
    const cpiTrend = computeCpiTrend(cpiSeries, asOfDate);

    expect(direction).toBe("down");
    expect(cpiTrend).toBe("down");
    expect(computeCautionFlag(direction, cpiTrend)).toBeNull();
  });

  it("direction=down, cpi_trend=up이면 인플레이션 재점화 주의 문구를 반환한다", () => {
    expect(computeCautionFlag("down", "up")).toBe(
      "인플레이션 재점화 주의: 금리는 하락 중이나 근원물가는 상승 추세",
    );
  });

  it("direction=up, cpi_trend=down이면 긴축 속도 조절 가능성 문구를 반환한다", () => {
    expect(computeCautionFlag("up", "down")).toBe(
      "긴축 속도 조절 가능성: 금리는 상승 중이나 물가는 둔화 추세",
    );
  });
});
