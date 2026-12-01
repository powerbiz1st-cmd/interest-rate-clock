import { describe, expect, it } from "vitest";
import { buildJourney, clockAngle, nextZone, zoneForAngle } from "@/lib/rate-clock/cycleZones";

describe("clockAngle", () => {
  it("maps the four axes onto 12/3/6/9 o'clock", () => {
    expect(clockAngle(50, 0.3)).toBeCloseTo(0); // 상승 → 12시
    expect(clockAngle(100, 0)).toBeCloseTo(90); // 높음 + 보합 → 3시 (A 금리 고점)
    expect(clockAngle(50, -0.3)).toBeCloseTo(180); // 하락 → 6시
    expect(clockAngle(0, 0)).toBeCloseTo(270); // 낮음 + 보합 → 9시 (D 금리 저점)
  });

  it("treats tiny 6-month changes as flat so zones do not flicker", () => {
    expect(clockAngle(1, 0.003)).toBeCloseTo(270);
    expect(clockAngle(1, -0.003)).toBeCloseTo(270);
  });
});

describe("zoneForAngle", () => {
  it("finds the Kostolany zone for each sector, including the one spanning 12 o'clock", () => {
    expect(zoneForAngle(0).key).toBe("EF");
    expect(zoneForAngle(359).key).toBe("EF");
    expect(zoneForAngle(30).key).toBe("FA");
    expect(zoneForAngle(90).key).toBe("AB");
    expect(zoneForAngle(180).key).toBe("BC");
    expect(zoneForAngle(225).key).toBe("CD");
    expect(zoneForAngle(270).key).toBe("DE");
  });

  it("cycles clockwise back to the start", () => {
    expect(nextZone(zoneForAngle(0)).key).toBe("FA");
    expect(nextZone(zoneForAngle(300)).key).toBe("EF");
  });
});

describe("buildJourney", () => {
  it("collapses consecutive months and absorbs one-month blips", () => {
    const pts = [
      { date: "2020-04", levelScore: 0, delta6m: -0.3 }, // CD
      { date: "2020-05", levelScore: 0, delta6m: -0.25 }, // CD
      { date: "2020-06", levelScore: 1, delta6m: 0 }, // DE
      { date: "2020-07", levelScore: 1, delta6m: 0 }, // DE
      { date: "2020-08", levelScore: 95, delta6m: 0 }, // AB (1개월 잡음)
      { date: "2020-09", levelScore: 1, delta6m: 0 }, // DE
      { date: "2020-10", levelScore: 69, delta6m: 0.04 }, // FA (현재, 1개월이어도 유지)
    ];
    const j = buildJourney(pts);
    expect(j.map((s) => s.zone.key)).toEqual(["CD", "DE", "FA"]);
    expect(j[1]).toMatchObject({ from: "2020-06", to: "2020-09", months: 4 });
    expect(j[2]).toMatchObject({ from: "2020-10", to: "2020-10" });
  });
});
