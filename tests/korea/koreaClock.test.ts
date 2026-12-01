import { describe, expect, it } from "vitest";
import { bokMoves, buildKoreaSnapshot, koreaCycleStarts } from "@/lib/korea/koreaClock";
import bok from "@/data/bok-base-rate.json";

const changes = bok.changes;

describe("한국은행 기준금리 표", () => {
  it("공식 표의 62개 행이 날짜순이고, 2008년 기준금리 도입과 최근 결정이 들어 있다", () => {
    expect(changes).toHaveLength(62);
    expect(changes[0]).toEqual({ date: "1999-05-06", rate: 4.75 });
    expect(changes.find((c) => c.date === "2020-03-17")?.rate).toBe(0.75);
    expect(changes.at(-1)).toEqual({ date: "2026-11-26", rate: 3.25 });
    for (let i = 1; i < changes.length; i++) expect(changes[i].date > changes[i - 1].date).toBe(true);
  });
});

describe("koreaCycleStarts", () => {
  it("인상 직전의 마지막 인하(금리 저점)마다 사이클을 나눈다", () => {
    expect(koreaCycleStarts(changes)).toEqual(["1999-05", "2001-09", "2004-11", "2009-02", "2016-06", "2020-05", "2025-05"]);
  });

  it("bokMoves는 금리가 바뀐 날만 인상/인하로 만든다", () => {
    const m = bokMoves([
      { date: "2020-01-01", rate: 1.25 },
      { date: "2020-03-17", rate: 0.75 },
      { date: "2021-08-26", rate: 0.75 },
      { date: "2021-11-25", rate: 1.0 },
    ]);
    expect(m).toEqual([
      { date: "2020-03-17", kind: "cut", delta: -0.5 },
      { date: "2021-11-25", kind: "hike", delta: 0.25 },
    ]);
  });
});

describe("buildKoreaSnapshot", () => {
  const snap = buildKoreaSnapshot(changes, "2026-12-01", "bok-table");

  it("끝난 사이클은 저점(D)에서 시작해 정확히 한 바퀴 돈다", () => {
    const done = snap.cycles.filter((c) => c.end !== null);
    expect(done).toHaveLength(6);
    for (const c of done) {
      expect(c.points[0].angle).toBe(270);
      expect(c.laps).toBeCloseTo(1, 1);
    }
  });

  it("역행 없이 시계 방향으로만 움직인다", () => {
    for (const c of snap.cycles) {
      for (let i = 1; i < c.points.length; i++) {
        expect((c.points[i].angle - c.points[i - 1].angle + 360) % 360).toBeLessThan(270);
      }
    }
  });

  it("현재 기준금리·최근 결정·진행 중 사이클을 돌려준다", () => {
    expect(snap.rate).toBe(3.25);
    expect(snap.lastChange).toEqual({ date: "2026-11-26", rate: 3.25, delta: 0.25 });
    const cur = snap.cycles.at(-1)!;
    expect(cur.end).toBeNull();
    expect(cur.start).toBe("2025-05");
    expect(cur.points.at(-1)!.side).toBe("rising");
  });
});
