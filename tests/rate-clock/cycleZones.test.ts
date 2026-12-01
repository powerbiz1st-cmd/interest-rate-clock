import { describe, expect, it } from "vitest";
import { buildJourney, nextZone, zoneForAngle } from "@/lib/rate-clock/cycleZones";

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
      { date: "2020-04", angle: 230 }, // CD
      { date: "2020-05", angle: 240 }, // CD
      { date: "2020-06", angle: 270 }, // DE
      { date: "2020-07", angle: 275 }, // DE
      { date: "2020-08", angle: 100 }, // AB (1개월 잡음)
      { date: "2020-09", angle: 280 }, // DE
      { date: "2020-10", angle: 40 }, // FA (현재, 1개월이어도 유지)
    ];
    const j = buildJourney(pts);
    expect(j.map((s) => s.zone.key)).toEqual(["CD", "DE", "FA"]);
    expect(j[1]).toMatchObject({ from: "2020-06", to: "2020-09", months: 4 });
    expect(j[2]).toMatchObject({ from: "2020-10", to: "2020-10" });
  });
});
