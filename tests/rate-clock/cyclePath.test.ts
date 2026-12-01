import { describe, expect, it } from "vitest";
import { buildCyclePath, type CyclePathInput } from "@/lib/rate-clock/cyclePath";
import { extractPolicyMoves, lastPolicyMoveAt } from "@/lib/rate-clock/policyMoves";
import { RateSeries } from "@/lib/fred/series";

const pt = (date: string, levelScore: number, lastMove: "hike" | "cut" | null, lastMoveDate: string | null): CyclePathInput => ({
  date,
  levelScore,
  lastMove,
  lastMoveDate,
  delta6m: 0,
});

/** 모든 연속한 두 점 사이에서 시계 방향 진행량이 0 이상(역행 없음)인지 */
function neverBackward(angles: number[]) {
  for (let i = 1; i < angles.length; i++) {
    const d = (angles[i] - angles[i - 1] + 360) % 360;
    expect(d).toBeLessThan(270); // 뒤로 가면 360에 가까운 값이 나온다
  }
}

describe("policyMoves", () => {
  it("detects hikes and cuts from target-range changes", () => {
    const s = new RateSeries([
      { date: "2024-01-01", value: 5.5 },
      { date: "2024-09-19", value: 5.0 },
      { date: "2024-11-08", value: 4.75 },
      { date: "2026-09-17", value: 4.0 },
      { date: "2026-09-18", value: 4.0 },
    ]);
    const moves = extractPolicyMoves(s);
    expect(moves.map((m) => m.kind)).toEqual(["cut", "cut", "cut"]);
    expect(lastPolicyMoveAt(moves, "2024-10-01")).toEqual({ lastMove: "cut", lastMoveDate: "2024-09-19" });
    expect(lastPolicyMoveAt(moves, "2023-01-01")).toEqual({ lastMove: null, lastMoveDate: null });
  });
});

describe("buildCyclePath", () => {
  it("places the cutting side on the lower half (A→D) and the hiking side on the upper half (D→A)", () => {
    const { points } = buildCyclePath([
      pt("2020-04", 0, "cut", "2020-03-16"), // 인하기, 저점 → D(270°)
      pt("2022-04", 5, "hike", "2022-03-17"), // 저점 근처 인상 → 인상기 시작
      pt("2023-08", 95, "hike", "2023-07-27"), // 인상기 고점 근처
      pt("2024-10", 86, "cut", "2024-09-19"), // 고점 근처 인하 → 인하기
    ]);
    expect(points[0]).toMatchObject({ side: "falling", angle: 270 });
    expect(points[1].side).toBe("rising");
    expect(points[1].angle).toBeCloseTo(279);
    expect(points[2].angle).toBeCloseTo(81);
    expect(points[3].side).toBe("falling");
    expect(points[3].angle).toBeCloseTo(115.2);
    neverBackward(points.map((p) => p.angle));
  });

  it("holds position during a pause instead of snapping back to the peak", () => {
    const { points } = buildCyclePath([
      pt("2025-01", 77, "cut", "2024-12-18"),
      pt("2025-06", 77, "cut", "2024-12-18"), // 동결 6개월
      pt("2025-10", 73, "cut", "2025-09-17"),
    ]);
    expect(points[1].angle).toBeCloseTo(points[0].angle);
    expect(points[2].angle).toBeGreaterThan(points[1].angle);
  });

  it("treats a single hike in the middle of a cutting phase as a reversal signal and keeps the position", () => {
    const { points, signals } = buildCyclePath([
      pt("2026-08", 65, "cut", "2025-12-10"),
      pt("2026-10", 69, "hike", "2026-09-17"),
      pt("2026-11", 69, "hike", "2026-09-17"),
    ]);
    expect(points.map((p) => p.side)).toEqual(["falling", "falling", "falling"]);
    expect(points[1].angle).toBeCloseTo(points[0].angle);
    expect(points[1].held).toBe(true);
    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({ date: "2026-09", kind: "reversal" });
    neverBackward(points.map((p) => p.angle));
  });

  it("switches forward (skipping the trough) once counter moves repeat", () => {
    const { points, signals } = buildCyclePath([
      pt("2026-08", 65, "cut", "2025-12-10"),
      pt("2026-10", 69, "hike", "2026-09-17"),
      pt("2026-12", 74, "hike", "2026-11-05"),
    ]);
    expect(points[2].side).toBe("rising");
    expect(signals.map((s) => s.kind)).toEqual(["reversal", "early-switch"]);
    neverBackward(points.map((p) => p.angle));
  });
});
