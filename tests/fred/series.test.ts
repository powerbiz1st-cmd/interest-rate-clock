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

describe("RateSeries.toYoY", () => {
  // FRED의 CPILFESL은 YoY %가 아니라 지수(index) 값이므로 12개월 전 대비 변화율을
  // 직접 계산해야 한다 (실제 FRED 응답으로 검증된 버그 수정, PROGRESS.md 참조).
  it("지수 시리즈를 12개월 전 대비 변화율(%) 시리즈로 변환한다", () => {
    const index = new RateSeries([
      { date: "2023-01-01", value: 300 },
      { date: "2024-01-01", value: 315 }, // 300 대비 +5%
    ]);

    const yoy = index.toYoY();

    expect(yoy.all).toEqual([{ date: "2024-01-01", value: 5 }]);
  });

  it("12개월 전 데이터가 없는 초반 구간은 결과에서 제외된다", () => {
    const index = new RateSeries([
      { date: "2023-06-01", value: 300 },
      { date: "2023-12-01", value: 305 },
      { date: "2024-06-01", value: 306 },
    ]);

    const yoy = index.toYoY();

    expect(yoy.all.map((p) => p.date)).toEqual(["2024-06-01"]);
  });
});
