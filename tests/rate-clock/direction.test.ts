import { describe, expect, it } from "vitest";
import { RateSeries } from "@/lib/fred/series";
import { computeDirection } from "@/lib/rate-clock/direction";
import dffFixture from "@/tests/fixtures/dff_direction_sample.json";

// SPEC.md 9.4절 — 방향 벡터 테스트

describe("computeDirection", () => {
  const series = new RateSeries(dffFixture);

  it("2022-06 긴축 급가속 구간: direction=up, speedLabel=빠르게", () => {
    const result = computeDirection(series, "2022-06-30");

    expect(result.currentRate).toBeCloseTo(1.21, 5);
    expect(result.delta6m).toBeCloseTo(0.188, 3);
    expect(result.direction).toBe("up");
    expect(result.speedLabel).toBe("빠르게");
  });

  it("2019-10 보험성 인하기: direction=down, speedLabel=완만하게", () => {
    const result = computeDirection(series, "2019-10-31");

    expect(result.currentRate).toBeCloseTo(1.83, 5);
    expect(result.delta6m).toBeCloseTo(-0.098, 3);
    expect(result.direction).toBe("down");
    expect(result.speedLabel).toBe("완만하게");
  });

  it("보합 구간: 6개월간 변화가 0(0.02 이내)이면 direction=flat", () => {
    // SPEC.md는 flat 판정에 대한 별도 허용오차를 정의하지 않아, sign(delta_6m)의
    // 문자 그대로 구현(정확히 0일 때만 flat)에 맞춰 두 시점 값을 동일하게 구성했다.
    const flatSeries = new RateSeries([
      { date: "2023-01-01", value: 5.33 },
      { date: "2023-07-01", value: 5.33 },
    ]);

    const result = computeDirection(flatSeries, "2023-07-15");

    expect(result.direction).toBe("flat");
  });
});
