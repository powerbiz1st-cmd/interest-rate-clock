import { describe, expect, it } from "vitest";
import { RateSeries } from "@/lib/fred/series";
import { extractPeakTroughPairs } from "@/lib/rate-clock/cycles";
import { buildTrajectory } from "@/lib/rate-clock/trajectory";
import usrecFixture from "@/tests/fixtures/usrec_2000_2026.json";
import dffFixture from "@/tests/fixtures/dff_level_score_sample.json";

describe("buildTrajectory", () => {
  it("미완결 사이클의 peak(2020-04)부터 asOfDate까지 월별 궤적을 만든다", () => {
    const dff = new RateSeries(dffFixture);
    const { completedCycles, incompleteCycle } = extractPeakTroughPairs(
      usrecFixture as { date: string; value: 0 | 1 }[],
    );

    const trajectory = buildTrajectory(dff, completedCycles, incompleteCycle, "2023-08-15");

    expect(trajectory[0].date).toBe("2020-04");
    expect(trajectory[trajectory.length - 1].date).toBe("2023-08");
    // 2020-04 ~ 2023-08 = 41개월
    expect(trajectory).toHaveLength(41);
    expect(trajectory[0].levelScore).toBeGreaterThanOrEqual(0);
    expect(trajectory[0].levelScore).toBeLessThanOrEqual(3);
    expect(trajectory[trajectory.length - 1].levelScore).toBeGreaterThanOrEqual(90);
    expect(trajectory[trajectory.length - 1].direction).toBe("up");
    expect(typeof trajectory[trajectory.length - 1].delta6m).toBe("number");
  });
});
