import { describe, expect, it } from "vitest";
import { generateSummary } from "@/lib/rate-clock/summary";
import { findForbiddenPhrases } from "@/lib/rate-clock/complianceGuard";

// SPEC.md 4.6절(텍스트 요약) + 1.2절(예측 금지 핵심 원칙) 검증

describe("generateSummary", () => {
  it("보합 상태(direction=flat)는 전용 문구를 사용한다", () => {
    const summary = generateSummary(50, "flat", "완만하게", null);
    expect(summary).toBe(
      "현재 정책금리는 사이클 내에서 중간 구간에 있으며, 보합 상태를 유지하고 있습니다.",
    );
  });

  it("상승/하락 상태는 속도 라벨과 방향 라벨을 포함한다", () => {
    const summary = generateSummary(20, "down", "완만하게", null);
    expect(summary).toBe(
      "현재 정책금리는 사이클 내에서 낮음 구간에 있으며, 완만하게 하락 하는 중입니다.",
    );
  });

  it("caution flag가 있으면 문장 끝에 괄호로 덧붙인다", () => {
    const summary = generateSummary(80, "up", "빠르게", "긴축 속도 조절 가능성: 예시");
    expect(summary.endsWith("(긴축 속도 조절 가능성: 예시)")).toBe(true);
  });

  it("어떤 입력 조합에서도 예측성 표현을 포함하지 않는다 (SPEC.md 1.2절)", () => {
    const cases: Array<[number, "up" | "down" | "flat", "빠르게" | "완만하게"]> = [
      [10, "up", "빠르게"],
      [50, "down", "완만하게"],
      [90, "flat", "완만하게"],
    ];

    for (const [level, direction, speed] of cases) {
      const summary = generateSummary(level, direction, speed, null);
      expect(findForbiddenPhrases(summary)).toEqual([]);
    }
  });
});
