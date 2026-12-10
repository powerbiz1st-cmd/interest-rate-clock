import { describe, expect, it } from "vitest";
import { RateSeries } from "@/lib/fred/series";
import { extractPeakTroughPairs } from "@/lib/rate-clock/cycles";
import { buildCycleHistory } from "@/lib/rate-clock/cycleHistory";
import { extractPolicyMoves, filterPolicyMoves, joinPolicyTargets } from "@/lib/rate-clock/policyMoves";

/** 월별 데이터 생성 도우미 */
function months(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split("-").map(Number);
  const [ey, em] = to.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

const RECESSIONS: [string, string][] = [
  ["1980-02", "1980-07"],
  ["1981-08", "1982-11"],
  ["1990-08", "1991-03"],
  ["2001-04", "2001-11"],
];

/** 정책금리 시나리오: 침체 끝에 저점(2%), 그 사이에 올라 고점(8%)을 찍고 다시 내려감 */
function rateAt(m: string): number {
  const [y, mo] = m.split("-").map(Number);
  const t = y + (mo - 1) / 12;
  const cycles: [number, number][] = [
    [1982.83, 1991.17],
    [1991.17, 2001.83],
  ];
  for (const [a, b] of cycles) {
    if (t >= a && t < b) {
      const x = (t - a) / (b - a); // 0→1
      return 2 + 6 * Math.sin(Math.PI * x); // 2 → 8 → 2
    }
  }
  return t < 1982.83 ? 12 : 2;
}

function fixture(lastMonth: string) {
  const ms = months("1975-01", lastMonth);
  const usrec = ms.map((m) => ({ date: m, value: (RECESSIONS.some(([a, b]) => m >= a && m <= b) ? 1 : 0) as 0 | 1 }));
  const dff = new RateSeries(ms.map((m) => ({ date: `${m}-01`, value: Math.round(rateAt(m) * 4) / 4 })));
  // 목표금리 = 실효금리를 0.25 단위로 맞춘 값 (1982-09부터만 존재)
  const target = dff.all.filter((p) => p.date >= "1982-09-01");
  const moves = extractPolicyMoves(new RateSeries(joinPolicyTargets(target, [])));
  const { completedCycles } = extractPeakTroughPairs(usrec);
  return { dff, completedCycles, moves };
}

describe("joinPolicyTargets", () => {
  it("uses the legacy single target only until the range series starts", () => {
    const joined = joinPolicyTargets(
      [
        { date: "2008-10-29", value: 1.0 },
        { date: "2008-12-15", value: 1.0 },
        { date: "2008-12-16", value: 1.0 },
      ],
      [{ date: "2008-12-16", value: 0.25 }],
    );
    expect(joined.map((p) => p.value)).toEqual([1.0, 1.0, 0.25]);
    expect(extractPolicyMoves(new RateSeries(joined))).toEqual([{ date: "2008-12-16", kind: "cut", delta: -0.75 }]);
  });
});

describe("filterPolicyMoves", () => {
  it("ignores small back-and-forth tweaks but keeps a real 0.25%p reversal", () => {
    const moves = filterPolicyMoves(
      [
      { date: "1984-01-05", kind: "hike", delta: 0.5 },
      { date: "1984-02-05", kind: "cut", delta: -0.0625 }, // 잔 조정 → 무시
      { date: "1984-03-05", kind: "hike", delta: 0.125 },
      { date: "1984-04-05", kind: "cut", delta: -0.125 },
      { date: "1984-05-05", kind: "cut", delta: -0.125 }, // 누적 0.25 → 인하 전환
      { date: "2026-09-17", kind: "hike", delta: 0.25 }, // 오늘날 단위 → 그대로
      ],
      0.25,
    );
    expect(moves.map((m) => [m.date, m.kind])).toEqual([
      ["1984-01-05", "hike"],
      ["1984-03-05", "hike"],
      ["1984-05-05", "cut"],
      ["2026-09-17", "hike"],
    ]);
  });
});

describe("buildCycleHistory", () => {
  const { dff, completedCycles, moves } = fixture("2006-12");
  const history = buildCycleHistory({ dff, completedCycles, policyMoves: moves, asOfDate: "2006-12-15" });

  it("lists only completed cycles, split at recession troughs from 1982 on", () => {
    expect(history.map((c) => [c.start, c.end])).toEqual([
      ["1982-11", "1991-03"],
      ["1991-03", "2001-11"],
    ]);
    expect(history[0].months).toBe(101); // 1982-11 ~ 1991-03
    expect(history[0].points[0].date).toBe("1982-11");
  });

  it("moves only clockwise and completes about one lap for a full low→high→low cycle", () => {
    const c = history[1];
    for (let i = 1; i < c.points.length; i++) {
      const d = (c.points[i].angle - c.points[i - 1].angle + 360) % 360;
      expect(d).toBeLessThan(270);
    }
    expect(c.laps).toBeGreaterThan(0.8);
    expect(c.laps).toBeLessThan(1.2);
    expect(c.peakRate).toBe(8);
    expect(c.lowRate).toBeLessThanOrEqual(2.25);
  });

  it("uses only data inside the cycle: more data afterwards changes nothing", () => {
    const short = fixture("2001-12");
    const h2 = buildCycleHistory({
      dff: short.dff,
      completedCycles: short.completedCycles,
      policyMoves: short.moves,
      asOfDate: "2001-12-15",
    });
    expect(h2[1].points).toEqual(history[1].points);
  });
});

describe("defaultMinReversal", () => {
  it("needs a larger reversal before 1990 when the Fed fine-tuned in small steps", async () => {
    const { defaultMinReversal } = await import("@/lib/rate-clock/policyMoves");
    expect(defaultMinReversal("1985-06-01")).toBe(0.5);
    expect(defaultMinReversal("2026-09-17")).toBe(0.25);
  });
});
