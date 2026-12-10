import { describe, expect, it } from "vitest";
import { daysUntil, formatMeeting, nextMeeting } from "@/lib/rate-clock/meetings";
import { buildFeedItems, renderRss } from "@/lib/rate-clock/feed";

describe("회의 일정", () => {
  it("오늘 이후 첫 결정일을 찾는다 (FOMC는 둘째 날 발표)", () => {
    expect(nextMeeting("fomc", "2026-12-01")).toMatchObject({ start: "2026-12-08", end: "2026-12-09", sep: true });
    expect(nextMeeting("fomc", "2026-12-09")?.end).toBe("2026-12-09");
    expect(nextMeeting("fomc", "2026-12-10")?.end).toBe("2027-01-27");
  });

  it("한국은행 2027년 일정이 없으면 null", () => {
    expect(nextMeeting("bok", "2026-12-01")).toBeNull();
    expect(nextMeeting("bok", "2026-11-20")?.end).toBe("2026-11-26");
  });

  it("D-day와 표기", () => {
    expect(daysUntil("2026-12-01", "2026-12-09")).toBe(8);
    expect(formatMeeting({ start: "2026-12-08", end: "2026-12-09" })).toBe("12월 8–9일");
    expect(formatMeeting({ start: "2026-11-26", end: "2026-11-26" })).toBe("11월 26일");
  });
});

describe("RSS 피드", () => {
  const items = buildFeedItems({
    siteUrl: "https://example.com/rc",
    usMoves: [
      { date: "2019-07-31", kind: "cut", delta: -0.25 },
      { date: "2026-09-17", kind: "hike", delta: 0.25 },
    ],
    usTargetAt: () => 4,
    krChanges: [
      { date: "2026-08-27", rate: 3.0 },
      { date: "2026-11-26", rate: 3.25 },
    ],
    usPath: [
      { date: "2026-01", angle: 140 },
      { date: "2026-02", angle: 160 },
      { date: "2026-03", angle: 161 },
    ],
    krPath: [],
    usSignals: [{ date: "2026-09", kind: "reversal", text: "역행" }],
    krSignals: [],
    since: "2020-01-01",
  });

  it("최근 결정·구간 진입·역행 신호를 최신순으로 담고 기간 밖은 뺀다", () => {
    expect(items.map((i) => i.title)).toEqual([
      "[한국은행] 기준금리 인상 +0.25%p → 3.25%",
      "[연준] 기준금리 인상 +0.25%p",
      "[미국 금리시계] 역행 신호 2026.09",
      "[미국 금리시계] B→C 경기 둔화 · 금리 인하기 구간 진입",
    ]);
  });

  it("RSS 2.0 XML로 쓰고 특수문자를 이스케이프한다", () => {
    const xml = renderRss([{ date: "2026-01-01", title: "A & B", description: "<x>", link: "https://e.com" }], "https://e.com", new Date("2026-12-01T00:00:00Z"));
    expect(xml).toContain('<rss version="2.0">');
    expect(xml).toContain("A &amp; B");
    expect(xml).toContain("&lt;x&gt;");
  });
});
