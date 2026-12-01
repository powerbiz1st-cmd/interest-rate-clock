"use client";

import { useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useKoreaClock, useRateClock, useRateClockHistory } from "@/lib/client/useRateClock";
import { CycleBrowser } from "@/components/cycle/CycleExplorer";
import { PolicyCalendar } from "@/components/PolicyCalendar";
import { krZone, rateGap, usZone } from "@/components/KoreaSummary";
import { Icon } from "@/components/icons";
import type { ViewRecord } from "@/lib/client/cycleRecords";

const dot = (d: string) => d.replaceAll("-", ".");

export default function KoreaPage() {
  const { data: kr, error, loading } = useKoreaClock();
  const { data: us } = useRateClock();
  const { data: usHist } = useRateClockHistory("all");
  const [since, setSince] = useState<"2008" | "1999">("2008");

  if (loading) return <p className="state">불러오는 중…</p>;
  if (error || !kr) return <p className="state">데이터를 불러오지 못했습니다. ({error})</p>;

  const records: ViewRecord[] = kr.cycles.map((c) => ({ ...c, recessionMonths: 0 }));
  const decisions = kr.changes.slice(1).map((c, i) => ({ date: c.date, delta: Math.round((c.rate - kr.changes[i].rate) * 100) / 100, rate: c.rate }));
  const k = krZone(kr);
  const u = us ? usZone(us) : null;
  const gap = us ? rateGap(us, kr) : null;

  // 한·미 월별 비교 (미국은 실효금리 주간값을 월 평균으로)
  const usMonthly = new Map<string, number[]>();
  for (const p of usHist?.policyRate ?? []) {
    const m = p.date.slice(0, 7);
    if (!usMonthly.has(m)) usMonthly.set(m, []);
    usMonthly.get(m)!.push(p.value);
  }
  const compare = kr.monthly
    .filter((p) => p.date >= (since === "2008" ? "2008-01" : "1999-05"))
    .map((p) => {
      const v = usMonthly.get(p.date);
      const usRate = v ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null;
      return { date: p.date, kr: p.rate, us: usRate, gap: usRate === null ? null : Math.round((p.rate - usRate) * 100) / 100 };
    });

  return (
    <>
      <header className="page-h">
        <div>
          <h1>한국 금리시계</h1>
          <p>한국은행 기준금리가 금리 사이클의 어디쯤에 있는지, 미국 흐름과 함께 봐요</p>
        </div>
        <span className="pill acc" title={kr.source === "ecos" ? "한국은행 ECOS API" : "한국은행 '기준금리 추이' 표"}>
          {kr.source === "ecos" ? "한국은행 ECOS" : "한국은행 기준금리 추이"} · {dot(kr.asOf)} 기준
        </span>
      </header>

      <div className="dash">
        <section className="panel hero span-8">
          <span className="muted">한국은행 기준금리</span>
          <div className="big-num num">
            {kr.rate.toFixed(2)}
            <small>%</small>
          </div>
          <div className="kv">
            {kr.lastChange && (
              <div>
                <span className="muted small">최근 결정</span>
                <b className="num">
                  {dot(kr.lastChange.date)} {kr.lastChange.delta > 0 ? "▲" : "▼"} {Math.abs(kr.lastChange.delta).toFixed(2)}%p
                </b>
              </div>
            )}
            <div>
              <span className="muted small">금리시계</span>
              <b style={{ color: k.zone.color }}>
                {k.zone.from}→{k.zone.to} {k.zone.short} · {k.side === "falling" ? "인하기" : "인상기"}
              </b>
            </div>
            {gap !== null && (
              <div>
                <span className="muted small">한미 금리차</span>
                <b className="num" style={{ color: gap < 0 ? "var(--bad)" : "var(--ok)" }}>
                  {gap > 0 ? "+" : ""}
                  {gap.toFixed(2)}%p
                </b>
              </div>
            )}
          </div>
          {u && (
            <p className="summary">
              미국은 지금 <b style={{ color: u.zone.color }}>{u.zone.name}</b> 구간, 한국은 <b style={{ color: k.zone.color }}>{k.zone.name}</b> 구간이에요.
              {u.side !== k.side
                ? " 두 나라의 금리 방향이 엇갈리고 있어요 — 금리차와 환율 변화를 함께 봐야 하는 시기예요."
                : " 두 나라가 같은 방향으로 움직이고 있어요."}
            </p>
          )}
        </section>

        <PolicyCalendar bank="bok" className="span-4" decisions={decisions} />

        <section className="panel span-12">
          <div className="panel-h">
            <h2>
              <Icon name="clock" /> 한국 금리 사이클
            </h2>
          </div>
          <CycleBrowser
            records={records}
            timelineNote="한국은 공식 경기순환 판정이 늦게 나와서, 금리 사이클 자체로 나눴어요: 인하가 이어지다 첫 인상이 나오기 직전의 마지막 인하(금리 저점, D)부터 다음 저점까지예요."
            pastNote="지난 사이클은 시작 저점→고점→끝 저점 구간별 상대 위치로 봤어요. 진행 중인 사이클은 직전 3개 사이클과 지금까지의 금리 범위 대비 위치예요."
            rateCaption="기준금리"
          />
          <p className="muted small">
            자산 가이드는 코스톨라니 이론이에요. 과거 성과 검증은 미국 자료로만 했기 때문에 한국 화면에서는 이론만 보여드려요. 1999년~2008년 2월은 콜금리 목표예요.
          </p>
        </section>

        <section className="panel span-12">
          <div className="panel-h">
            <h2>
              <Icon name="chart" /> 한국 기준금리와 미국 정책금리
            </h2>
            <div className="seg" role="tablist" aria-label="기간">
              {(["2008", "1999"] as const).map((v) => (
                <button key={v} type="button" role="tab" aria-selected={since === v} className={since === v ? "on" : undefined} onClick={() => setSince(v)}>
                  {v === "2008" ? "2008년부터" : "1999년부터"}
                </button>
              ))}
            </div>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%" minWidth={300}>
              <ComposedChart data={compare} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={{ stroke: "var(--line)" }} minTickGap={50} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} width={40} unit="%" />
                <Tooltip
                  contentStyle={{ backgroundColor: "var(--surface-solid)", border: "1px solid var(--line-strong)", borderRadius: 10, color: "var(--fg)", fontSize: 12 }}
                  labelFormatter={(l) => dot(String(l))}
                />
                <ReferenceLine y={0} stroke="var(--line-strong)" />
                <Area isAnimationActive={false} type="stepAfter" dataKey="gap" name="한미 금리차(한−미)" stroke="none" fill="var(--bad)" fillOpacity={0.15} />
                <Line isAnimationActive={false} type="stepAfter" dataKey="kr" name="한국 기준금리" stroke="var(--heat)" strokeWidth={2.5} dot={false} />
                <Line isAnimationActive={false} type="monotone" dataKey="us" name="미국 정책금리" stroke="var(--accent)" strokeWidth={2} dot={false} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="legend">
            <span>
              <i style={{ backgroundColor: "var(--heat)", borderRadius: 999 }} />
              한국 기준금리
            </span>
            <span>
              <i style={{ backgroundColor: "var(--accent)", borderRadius: 999 }} />
              미국 정책금리(실효금리 월평균)
            </span>
            <span>
              <i style={{ backgroundColor: "var(--bad)", opacity: 0.4 }} />
              한미 금리차(한−미)
            </span>
          </div>
        </section>
      </div>
    </>
  );
}
