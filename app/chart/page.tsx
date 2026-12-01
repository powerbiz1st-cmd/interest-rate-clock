"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAssetStats, useRateClock, useRateClockCycles, useRateClockHistory } from "@/lib/client/useRateClock";
import type { AssetStats } from "@/lib/rate-clock/assetStats";
import { buildViewRecords, indexByMonth, zoneSpans } from "@/lib/client/cycleRecords";
import { CYCLE_ZONES, zoneForAngle } from "@/lib/rate-clock/cycleZones";
import type { HistoryRange } from "@/lib/rate-clock/history";
import { CycleDial } from "@/components/cycle/CycleDial";
import { CycleGuide } from "@/components/CycleGuide";

const RANGE_TABS: { value: HistoryRange; label: string }[] = [
  { value: "cycle", label: "최근 사이클" },
  { value: "10y", label: "최근 10년" },
  { value: "all", label: "전체" },
];

/** YYYY-MM(-DD) → 그 날 0시(UTC) 타임스탬프 */
const ts = (d: string) => Date.parse(`${d.length === 7 ? `${d}-01` : d}T00:00:00Z`);
const monthAfter = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
};
const ymOf = (t: number) => new Date(t).toISOString().slice(0, 7);
const dot = (m: string) => m.replace("-", ".");

export default function ChartPage() {
  const [range, setRange] = useState<HistoryRange>("cycle");
  const [showCpi, setShowCpi] = useState(false);
  const [showZones, setShowZones] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const { data, error, loading } = useRateClockHistory(range);
  const { data: clock } = useRateClock();
  const { data: hist } = useRateClockCycles();
  const { data: assetStats } = useAssetStats();

  const merged =
    data &&
    mergeSeries(data.policyRate, data.cpi).map((point) => ({
      ...point,
      t: ts(point.date),
    }));
  const t0 = merged?.[0]?.t ?? 0;
  const t1 = merged?.[merged.length - 1]?.t ?? 0;

  const records = clock ? buildViewRecords(clock, hist?.cycles ?? []) : [];
  const byMonth = indexByMonth(records);
  const spans = zoneSpans(byMonth)
    .map((s) => ({ ...s, x1: Math.max(ts(s.from), t0), x2: Math.min(ts(monthAfter(s.to)), t1) }))
    .filter((s) => s.x2 > s.x1);

  const onPick = (state: unknown) => {
    const s = state as { activeLabel?: number | string; activeTooltipIndex?: number | string | null } | null;
    let t = Number(s?.activeLabel);
    if (!Number.isFinite(t) && merged && s?.activeTooltipIndex != null) t = merged[Number(s.activeTooltipIndex)]?.t;
    if (Number.isFinite(t)) setPicked(ymOf(t));
  };

  return (
    <>
      <header className="page-h">
        <div>
          <h1>차트</h1>
          <p>정책금리 흐름과 경기침체 구간을 함께 봐요. 차트를 누르면 그 시점의 금리시계가 아래에 나와요.</p>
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
          <div className="row" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className={`chip${showZones ? " on zone-on" : ""}`} aria-pressed={showZones} onClick={() => setShowZones((v) => !v)}>
              <span className="zone-swatch" aria-hidden="true" />
              사이클 구간 표시
            </button>
            <button type="button" className={`chip${showCpi ? " on" : ""}`} aria-pressed={showCpi} onClick={() => setShowCpi((v) => !v)}>
              <span className="dot" style={{ ["--dot" as string]: "var(--series-cpi)", width: 8, height: 8 }} />
              근원 CPI YoY 오버레이
            </button>
          </div>
        </div>

        {loading && <p className="state">불러오는 중…</p>}
        {error && <p className="state">데이터를 불러오지 못했습니다. ({error})</p>}

        {merged && (
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%" minWidth={300}>
              <LineChart data={merged} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} onClick={onPick} style={{ cursor: "pointer" }}>
                <defs>
                  <filter id="lineGlow" x="-5%" y="-20%" width="110%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="b" />
                    <feMerge>
                      <feMergeNode in="b" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                {showZones &&
                  spans.map((s) => (
                    <ReferenceArea key={`z${s.from}`} x1={s.x1} x2={s.x2} fill={s.zone.color} fillOpacity={0.2} strokeOpacity={0} ifOverflow="hidden" />
                  ))}
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis
                  dataKey="t"
                  type="number"
                  scale="time"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={(t: number) => ymOf(t)}
                  tick={{ fontSize: 11, fill: "var(--muted)" }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--line)" }}
                  minTickGap={40}
                />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} width={40} unit="%" />
                <Tooltip
                  labelFormatter={(t) => {
                    const m = ymOf(Number(t));
                    const ref = byMonth.get(m);
                    const z = ref ? zoneForAngle(ref.record.points[ref.index].angle) : null;
                    return z ? `${dot(m)} · ${z.from}→${z.to} ${z.short}` : dot(m);
                  }}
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
                    x1={Math.max(ts(p.start), t0)}
                    x2={Math.min(ts(monthAfter(p.end)), t1)}
                    fill="var(--recession-band)"
                    strokeOpacity={0}
                    ifOverflow="hidden"
                  />
                ))}
                {picked && ts(picked) >= t0 && ts(picked) <= t1 && (
                  <ReferenceLine x={ts(picked)} stroke="var(--fg)" strokeDasharray="4 4" strokeOpacity={0.7} />
                )}
                <Line type="monotone" dataKey="policyRate" name="정책금리" stroke="var(--series-rate)" strokeWidth={2.5} dot={false} connectNulls filter="url(#lineGlow)" />
                {showCpi && (
                  <Line type="monotone" dataKey="cpi" name="근원 CPI YoY" stroke="var(--series-cpi)" strokeWidth={2.5} dot={false} connectNulls filter="url(#lineGlow)" />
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
        {showZones && (
          <div className="legend">
            {CYCLE_ZONES.map((z) => (
              <span key={z.key}>
                <i style={{ backgroundColor: z.color, opacity: 0.7 }} />
                {z.from}→{z.to} {z.short}
              </span>
            ))}
            <span className="muted">· 1982년 11월 이전은 구간 정보가 없어요</span>
          </div>
        )}
      </section>

      <PickedPanel picked={picked} byMonth={byMonth} merged={merged ?? []} assetStats={assetStats ?? undefined} onClear={() => setPicked(null)} />
    </>
  );
}

function PickedPanel({
  picked,
  byMonth,
  merged,
  assetStats,
  onClear,
}: {
  assetStats?: AssetStats;
  picked: string | null;
  byMonth: ReturnType<typeof indexByMonth>;
  merged: { date: string; policyRate: number | null }[];
  onClear: () => void;
}) {
  if (!picked) {
    return (
      <section className="panel pick-empty">
        <p className="muted">차트에서 궁금한 시점을 눌러 보세요. 그때 금리시계가 어디를 가리켰는지, 자금이 어디로 옮겨 가고 있었는지 여기에 보여드려요.</p>
      </section>
    );
  }

  const ref = byMonth.get(picked);
  if (!ref) {
    const rate = merged.find((p) => p.date.startsWith(picked) && p.policyRate != null)?.policyRate;
    return (
      <section className="panel">
        <div className="panel-h">
          <h2>{dot(picked)}</h2>
          <button type="button" className="chip" onClick={onClear}>
            닫기
          </button>
        </div>
        <p className="muted">
          {rate != null ? `정책금리 ${rate.toFixed(2)}%. ` : ""}이 시점은 연준 공식 목표금리 기록이 없는 1982년 11월 이전이라 금리시계 구간을 계산하지 않았어요.
        </p>
      </section>
    );
  }

  const { record, index } = ref;
  const point = record.points[index];
  const isNow = record.end === null && index === record.points.length - 1;
  const shown = record.points.slice(0, index + 1);
  const signals = record.signals.filter((s) => s.date <= point.date);
  const zone = zoneForAngle(point.angle);

  return (
    <section className="panel">
      <div className="panel-h">
        <h2>
          {dot(picked)} 금리시계
          <span className="pill acc" style={{ marginLeft: 8 }}>
            {dot(record.start)} – {record.end ? dot(record.end) : "지금"} 사이클
          </span>
        </h2>
        <button type="button" className="chip" onClick={onClear}>
          닫기
        </button>
      </div>
      <div className="cycle">
        <div className="dial-col">
          <CycleDial
            key={`${record.id}`}
            points={shown}
            signals={signals}
            value={point.rate != null ? `${point.rate.toFixed(2)}%` : `${point.levelScore ?? "-"}`}
            valueCaption={isNow ? "현재 정책금리" : "그 달 정책금리"}
            cursorLabel={isNow ? `지금 ${dot(point.date)}` : dot(point.date)}
          />
          <div className="cyc-stats">
            <div>
              <span className="muted small">시점</span>
              <b className="num">{dot(point.date)}</b>
            </div>
            <div>
              <span className="muted small">정책금리</span>
              <b className="num">{point.rate != null ? `${point.rate.toFixed(2)}%` : "-"}</b>
            </div>
            <div>
              <span className="muted small">국면</span>
              <b>{point.side === "falling" ? "인하기" : "인상기"}</b>
            </div>
            <div>
              <span className="muted small">구간</span>
              <b style={{ color: zone.color }}>
                {zone.from}→{zone.to} {zone.short}
              </b>
            </div>
          </div>
        </div>
        <CycleGuide path={shown} signals={signals} live={isNow} assetStats={assetStats} />
      </div>
    </section>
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
