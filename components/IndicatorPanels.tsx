"use client";

import { useAssetStats, useIndicators } from "@/lib/client/useRateClock";
import { ASSETS, CYCLE_ZONES, ASSET_GUIDE } from "@/lib/rate-clock/cycleZones";
import { GlowWave } from "./widgets";
import { Icon } from "./icons";

const ym = (d: string) => d.slice(0, 7).replace("-", ".");
const signed = (v: number, unit = "%p") => `${v > 0 ? "+" : ""}${v.toFixed(2)}${unit}`;

/** 금리시계 구간 판단을 뒷받침하는 보조 지표 3종 */
export function IndicatorPanels() {
  const { data } = useIndicators();
  if (!data) return null;
  const { spread, unemployment: un, m2 } = data;

  const spreadRead = spread.inverted
    ? "장단기 금리가 역전돼 있어요. 과거 경기침체에 앞서 자주 나타난 신호예요."
    : spread.minLast24m < 0
      ? "최근 2년 안에 역전됐다가 풀렸어요. 역전이 풀리며 다시 벌어지는 시기는 인하기(B~C)와 겹치는 경우가 많았어요."
      : spread.value < 0.5
        ? "금리차가 좁아요. 역전 여부를 지켜볼 시기예요."
        : "금리차가 정상(플러스)이에요.";
  const unRead = un.triggered
    ? "삼(Sahm) 규칙 신호가 켜졌어요 — 실업률이 빠르게 올라 침체 초입일 수 있어요."
    : un.sahm >= 0.3
      ? "실업률이 오르기 시작했어요. 삼 규칙 기준(0.5%p)에 가까워지는지 지켜봐요."
      : "실업률이 안정적이에요.";
  const m2Read =
    m2.yoy > m2.yoyYearAgo + 1
      ? "통화량 증가가 빨라지고 있어요 — 유동성이 풀리는 쪽(회복·호황 구간)과 어울려요."
      : m2.yoy < m2.yoyYearAgo - 1
        ? "통화량 증가가 느려지고 있어요 — 긴축이 이어지는 쪽과 어울려요."
        : "통화량 증가 속도가 작년과 비슷해요.";

  const cards = [
    {
      title: "장단기 금리차 (10년−2년)",
      value: signed(spread.value),
      sub: `1년 전 ${signed(spread.yearAgo)} · ${spread.date.replaceAll("-", ".")}`,
      tone: spread.inverted ? "bad" : spread.value < 0.5 ? "warn" : "ok",
      read: spreadRead,
      series: spread.series.map((p) => p.value),
    },
    {
      title: "실업률",
      value: `${un.value.toFixed(1)}%`,
      sub: `삼 규칙 ${un.sahm.toFixed(2)}%p (0.5 이상이면 경고) · ${ym(un.date)}`,
      tone: un.triggered ? "bad" : un.sahm >= 0.3 ? "warn" : "ok",
      read: unRead,
      series: un.series.map((p) => p.value),
    },
    {
      title: "M2 통화량 (전년 대비)",
      value: signed(m2.yoy, "%"),
      sub: `1년 전 ${signed(m2.yoyYearAgo, "%")} · ${ym(m2.date)}`,
      tone: m2.yoy < 0 ? "warn" : "ok",
      read: m2Read,
      series: m2.series.map((p) => p.value),
    },
  ];

  return (
    <>
      {cards.map((c) => (
        <section key={c.title} className="panel span-4 ind">
          <div className="panel-h">
            <h2>{c.title}</h2>
            <span className={`dot`} style={{ ["--dot" as string]: `var(--${c.tone})` }} />
          </div>
          <div className="stat-v num">{c.value}</div>
          <span className="muted small">{c.sub}</span>
          <div className="ind-spark">
            <GlowWave values={c.series} className="spark" />
          </div>
          <p className="small">{c.read}</p>
          <span className="muted small">최근 10년 · 출처 FRED</span>
        </section>
      ))}
    </>
  );
}

/** 구간 × 자산 실제 성과 표 */
export function AssetStatsTable() {
  const { data } = useAssetStats();
  if (!data) return null;
  return (
    <section className="panel span-12">
      <div className="panel-h">
        <h2>
          <Icon name="pulse" /> 구간별 자산 성과 (과거 검증)
        </h2>
        <span className="muted small">
          {ym(data.from)}~{ym(data.to)} · 미국 · 연환산
        </span>
      </div>
      <div className="tbl-wrap" tabIndex={0} role="region" aria-label="구간별 자산 성과 표 (가로로 스크롤)">
        <table className="stats">
          <thead>
            <tr>
              <th>구간</th>
              {ASSETS.map((a) => (
                <th key={a.key}>{a.label}</th>
              ))}
              <th>이론상 자금 이동</th>
            </tr>
          </thead>
          <tbody>
            {CYCLE_ZONES.map((z) => {
              const g = ASSET_GUIDE[z.key];
              return (
                <tr key={z.key}>
                  <td>
                    <b style={{ color: z.color }}>
                      {z.from}→{z.to}
                    </b>{" "}
                    {z.short}
                  </td>
                  {ASSETS.map((a) => {
                    const s = data.zones[z.key][a.key];
                    const best = data.best[z.key] === a.key;
                    const theory = g.flowTo === a.key;
                    return (
                      <td key={a.key} className={`num${best ? " best" : ""}${theory ? " theory" : ""}`} title={s ? `${s.months}개월, 상승한 달 ${s.winRate}%` : "표본 부족"}>
                        {s ? `${s.annual > 0 ? "+" : ""}${s.annual.toFixed(1)}%` : "–"}
                      </td>
                    );
                  })}
                  <td className="muted">
                    {ASSETS.find((a) => a.key === g.flowFrom)?.label} → {ASSETS.find((a) => a.key === g.flowTo)?.label}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small">
        <b className="best-key">초록 굵은 글씨</b>는 그 구간에서 실제로 가장 좋았던 자산, <span className="theory-key">밑줄</span>은 이론상 자금이 들어가는 자산이에요. 주식=나스닥 종합, 채권=10년 국채 금리로 추정한 총수익(듀레이션 8), 부동산=케이스-실러 전국 주택가격(1987~), 예금=3개월 국채 금리. 배당·세금·수수료는 빠져 있고,
        나스닥은 이 기간 장기 상승이 커서 주식이 대부분 구간에서 앞서는 경향이 있어요. 과거 성과가 미래를 보장하지 않아요.
      </p>
    </section>
  );
}
