"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useRateClockHistory } from "@/lib/client/useRateClock";
import type { HistoryRange } from "@/lib/rate-clock/history";

const RANGE_TABS: { value: HistoryRange; label: string }[] = [
  { value: "cycle", label: "최근 사이클" },
  { value: "10y", label: "최근 10년" },
  { value: "all", label: "전체" },
];

export default function ChartPage() {
  const [range, setRange] = useState<HistoryRange>("cycle");
  const [showCpi, setShowCpi] = useState(false);
  const { data, error, loading } = useRateClockHistory(range);

  const merged =
    data &&
    mergeSeries(data.policyRate, data.cpi).map((point) => ({
      ...point,
      dateLabel: point.date.slice(0, 7),
    }));

  return (
    <>
      <header className="page-h">
        <div>
          <h1>차트</h1>
          <p>정책금리 흐름과 경기침체 구간을 함께 봐요</p>
        </div>
      </header>

      <section className="panel">
        <div className="toolbar">
          <div className="seg" role="tablist" aria-label="기간 선택">
            {RANGE_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={range === tab.value}
                onClick={() => setRange(tab.value)}
                className={range === tab.value ? "on" : undefined}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button type="button" className={`chip${showCpi ? " on" : ""}`} aria-pressed={showCpi} onClick={() => setShowCpi((v) => !v)}>
            <span className="dot" style={{ ["--dot" as string]: "var(--series-cpi)", width: 8, height: 8 }} />
            근원 CPI YoY 오버레이
          </button>
        </div>

        {loading && <p className="state">불러오는 중…</p>}
        {error && <p className="state">데이터를 불러오지 못했습니다. ({error})</p>}

        {merged && (
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%" minWidth={300}>
              <LineChart data={merged} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <filter id="lineGlow" x="-5%" y="-20%" width="110%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="b" />
                    <feMerge>
                      <feMergeNode in="b" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fontSize: 11, fill: "var(--muted)" }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--line)" }}
                  minTickGap={40}
                />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} width={40} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface-solid)",
                    border: "1px solid var(--line-strong)",
                    borderRadius: 10,
                    color: "var(--fg)",
                    fontSize: 12,
                  }}
                  labelStyle={{ color: "var(--muted)" }}
                  cursor={{ stroke: "var(--line-strong)" }}
                />
                {data!.recessionPeriods.map((p) => (
                  <ReferenceArea
                    key={`${p.start}-${p.end}`}
                    x1={`${p.start}-01`}
                    x2={`${p.end}-28`}
                    fill="var(--recession-band)"
                    strokeOpacity={0}
                  />
                ))}
                <Line
                  type="monotone"
                  dataKey="policyRate"
                  name="정책금리"
                  stroke="var(--series-rate)"
                  strokeWidth={2.5}
                  dot={false}
                  connectNulls
                  filter="url(#lineGlow)"
                />
                {showCpi && (
                  <Line
                    type="monotone"
                    dataKey="cpi"
                    name="근원 CPI YoY"
                    stroke="var(--series-cpi)"
                    strokeWidth={2.5}
                    dot={false}
                    connectNulls
                    filter="url(#lineGlow)"
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="legend">
          <Legend color="var(--series-rate)" label="정책금리" />
          {showCpi && <Legend color="var(--series-cpi)" label="근원 CPI YoY" />}
          <span>
            <i style={{ backgroundColor: "var(--recession-band)", border: "1px solid var(--line-strong)" }} />
            NBER 경기침체 구간
          </span>
        </div>
      </section>
    </>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span>
      <i style={{ backgroundColor: color, borderRadius: 999, boxShadow: `0 0 8px ${color}` }} />
      {label}
    </span>
  );
}

interface MergedPoint {
  date: string;
  policyRate: number | null;
  cpi: number | null;
}

function mergeSeries(
  policyRate: { date: string; value: number }[],
  cpi: { date: string; value: number }[],
): MergedPoint[] {
  const byDate = new Map<string, MergedPoint>();
  for (const p of policyRate) {
    byDate.set(p.date, { date: p.date, policyRate: p.value, cpi: null });
  }
  for (const c of cpi) {
    const existing = byDate.get(c.date);
    if (existing) existing.cpi = c.value;
    else byDate.set(c.date, { date: c.date, policyRate: null, cpi: c.value });
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}
