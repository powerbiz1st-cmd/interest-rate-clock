"use client";

import Link from "next/link";
import { useRateClock } from "@/lib/client/useRateClock";
import { STATIC_DATA } from "@/lib/client/dataSource";
import { CycleExplorer } from "@/components/cycle/CycleExplorer";
import { DirectionIndicator } from "@/components/DirectionIndicator";
import { GlowWave, Ring } from "@/components/widgets";
import { Icon } from "@/components/icons";
import { PolicyCalendar } from "@/components/PolicyCalendar";
import { KoreaSummary } from "@/components/KoreaSummary";

const TREND_LABEL = { up: "상승 중", down: "하락 중", flat: "보합" } as const;

export default function HomePage() {
  const { data, error, loading } = useRateClock();

  if (loading) return <p className="state">불러오는 중…</p>;
  if (error || !data) return <p className="state">데이터를 불러오지 못했습니다. ({error})</p>;

  const refreshed = new Date(data.dataFreshness.lastRefreshedAt).toLocaleString("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const trend = data.trajectory.map((p) => p.levelScore);

  return (
    <>
      <header className="page-h">
        <div>
          <h1>금리시계</h1>
          <p>미국 연준 정책금리가 경기 사이클의 어디쯤, 어느 방향으로 가고 있는지 한눈에</p>
        </div>
        {STATIC_DATA ? (
          // 정적 배포(GitHub Pages)는 빌드 시점 스냅샷이라 "최신"이라고 하지 않고 기준일을 밝힌다
          <span className="pill acc" title="이 페이지는 아래 기준일의 FRED 데이터로 만든 스냅샷이에요">
            데이터 기준일 {data.asOf}
          </span>
        ) : data.dataFreshness.isStale ? (
          <span className="pill warn">데이터 갱신 지연 중</span>
        ) : (
          <span className="pill ok">
            <span className="dot" style={{ ["--dot" as string]: "var(--ok)", width: 7, height: 7 }} /> 최신 데이터
          </span>
        )}
      </header>

      <div className="dash">
        <section className="panel hero span-8">
          <span className="clock">{refreshed} 갱신</span>
          <span className="muted">기준일 {data.asOf} · 연방기금 실효금리</span>
          <div className="big-num num">
            {data.policyRate.current.toFixed(2)}
            <small>%</small>
          </div>
          <div className="kv">
            <div>
              <span className="muted small">목표 레인지</span>
              <b className="num">
                {data.policyRate.targetRangeLower.toFixed(2)}–{data.policyRate.targetRangeUpper.toFixed(2)}%
              </b>
            </div>
            <div>
              <span className="muted small">흐름</span>
              <b>
                <DirectionIndicator direction={data.direction.direction} speedLabel={data.direction.speedLabel} />
              </b>
            </div>
          </div>
          <p className="summary">{data.summaryText}</p>
          <div style={{ height: 70 }} />
          <GlowWave values={trend} className="wave" />
        </section>

        <PolicyCalendar
          bank="fomc"
          className="span-4"
          decisions={(data.recentMoves ?? []).map((m) => ({ date: m.date, delta: m.delta }))}
        />

        <section className="panel span-12">
          <div className="panel-h">
            <h2>
              <Icon name="clock" /> 사이클 위치
            </h2>
            <Link href="/detail" className="pill acc" style={{ textDecoration: "none" }}>
              판정 근거 보기 →
            </Link>
          </div>
          <CycleExplorer data={data} />
          <p className="muted small">
            3시 A = 금리 고점, 9시 D = 금리 저점. 위쪽 반원은 금리 인상기, 아래쪽은 인하기이고 순환은 시계 방향(A→B→…→F→A)으로만 나아가요. 링은 사이클 시작부터
            지나온 만큼 차오르고, 가운데 화살표와 빔이 지금 위치를 가리켜요.
          </p>
        </section>

        <section className="panel span-4">
          <div className="panel-h">
            <h2>레벨 스코어</h2>
            <span className="muted small">최근 3개 사이클 기준</span>
          </div>
          <div className="split">
            <Ring value={data.levelScore}>
              <b className="num">{data.levelScore}</b>
              <span className="muted small">/ 100</span>
            </Ring>
            <p className="muted small" style={{ maxWidth: 170 }}>
              0은 사이클 최저 금리, 100은 사이클 최고 금리 수준이에요.
            </p>
          </div>
        </section>

        <section className="panel span-4">
          <div className="panel-h">
            <h2>6개월 변화</h2>
            <DirectionIndicator direction={data.direction.direction} />
          </div>
          <div className="stat-v num">
            {data.direction.delta6m >= 0 ? "+" : ""}
            {(data.direction.delta6m * 6).toFixed(2)}
            <span className="muted" style={{ fontSize: 15, marginLeft: 4 }}>%p</span>
          </div>
          <p className="muted small">월평균 {data.direction.delta6m.toFixed(3)}%p · {data.direction.speedLabel}</p>
        </section>

        <section className="panel span-4">
          <div className="panel-h">
            <h2>근원 CPI (YoY)</h2>
            <span className={`pill ${data.cpi.trend === "up" ? "heat" : data.cpi.trend === "down" ? "ok" : ""}`}>
              {TREND_LABEL[data.cpi.trend]}
            </span>
          </div>
          <div className="stat-v num" style={{ color: "var(--heat)" }}>
            {data.cpi.yoy.toFixed(2)}
            <span className="muted" style={{ fontSize: 15, marginLeft: 4 }}>%</span>
          </div>
          <p className="muted small">전년 같은 달 대비 근원 소비자물가 상승률</p>
        </section>

        <KoreaSummary us={data} />

        {data.cautionFlag && (
          <section className="panel notice span-12">
            <div className="panel-h">
              <h2>
                <Icon name="info" /> 주의 신호
              </h2>
            </div>
            <p>{data.cautionFlag}</p>
          </section>
        )}
      </div>
    </>
  );
}
