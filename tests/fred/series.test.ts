import { describe, expect, it } from "vitest";
import { parseObservations, RateSeries } from "@/lib/fred/series";

// SPEC.md 9.6절 — FRED 데이터 결측/이상치 처리 테스트

describe("parseObservations", () => {
  it("문자열 '.' 결측 표기를 필터링하고 에러 없이 진행한다", () => {
    const raw = [
      { date: "2024-01-01", value: "5.33" },
      { date: "2024-01-02", value: "." },
      { date: "2024-01-03", value: "5.35" },
    ];

    const result = parseObservations(raw);

    expect(result).toHaveLength(2);
    expect(result.map((p) => p.value)).toEqual([5.33, 5.35]);
  });
});

describe("RateSeries.valueAt", () => {
  it("주말 결측치는 직전 영업일 값으로 forward-fill된다", () => {
    const series = new RateSeries([
      { date: "2024-01-04", value: 5.33 }, // 목
      { date: "2024-01-05", value: 5.33 }, // 금
      { date: "2024-01-08", value: 5.35 }, // 월 (다음 영업일)
    ]);

    expect(series.valueAt("2024-01-06")).toBe(5.33); // 토
    expect(series.valueAt("2024-01-07")).toBe(5.33); // 일
    expect(series.valueAt("2024-01-08")).toBe(5.35); // 월
  });
});
