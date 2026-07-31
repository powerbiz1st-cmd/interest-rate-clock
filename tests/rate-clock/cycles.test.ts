import { describe, expect, it } from "vitest";
import { extractPeakTroughPairs } from "@/lib/rate-clock/cycles";
import usrecFixture from "@/tests/fixtures/usrec_2000_2026.json";

// SPEC.md 9.2절 — 사이클 경계 산출 테스트

describe("extractPeakTroughPairs", () => {
  it("USREC 픽스처(2000-01~2026-06)에서 완결 사이클 3개와 미완결 사이클 1개를 산출한다", () => {
    const result = extractPeakTroughPairs(usrecFixture as { date: string; value: 0 | 1 }[]);

    expect(result.completedCycles).toEqual([
      { peak: "2001-02", trough: "2001-11" },
      { peak: "2007-11", trough: "2009-06" },
      { peak: "2020-01", trough: "2020-04" },
    ]);

    expect(result.incompleteCycle).toEqual({ peak: "2020-04", trough: null });
  });
});
