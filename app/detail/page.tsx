"use client";

import { useRateClock } from "@/lib/client/useRateClock";
import { DirectionIndicator } from "@/components/DirectionIndicator";
import { Ring } from "@/components/widgets";
import { Icon } from "@/components/icons";
import { AssetStatsTable, IndicatorPanels } from "@/components/IndicatorPanels";

export default function DetailPage() {
  const { data, error, loading } = useRateClock();

  return (
    <>
      <header className="page-h">
        <div>
          <h1>상세 정보</h1>
          <p>금리시계가 지금 위치를 이렇게 판단한 근거예요</p>
        </div>
        {data && <span className="pill acc num">기준일 {data.asOf}</span>}
      </header>

      {loading && <p className="state">불러오는 중…</p>}
      {error && <p className="state">데이터를 불러오지 못했습니다. ({error})</p>}

      {data && (
        <div className="dash">
          <section className="panel span-6">
            <div className="panel-h">
              <h2>
                <Icon name="pulse" /> 레벨 스코어
              </h2>
              <span className="muted small">0 = 사이클 최저 · 100 = 최고</span>
            </div>
            <div className="split">
              <Ring value={data.levelScore} size={132} stroke={12}>
                <b className="num">{data.levelScore}</b>
                <span className="muted small">/ 100</span>
              </Ring>
              <div style={{ flex: 1, minWidth: 200, display: "grid", gap: 10 }}>
                <div
                  className="bar"
                  role="progressbar"
                  aria-valuenow={data.levelScore}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="레벨 스코어 게이지"
                >
                  <i style={{ width: `${data.levelScore}%` }} />
                </div>
                <div className="scale">
                  <span>낮음</span>
                  <span>중간</span>
                  <span>높음</span>
                </div>
                <div className="set-row" style={{ marginTop: 6 }}>
                  <span className="muted">방향/속도</span>
                  <DirectionIndicator direction={data.direction.direction} speedLabel={data.direction.speedLabel} />
                </div>
              </div>
            </div>
          </section>

          <section className="panel span-6">
            <div className="panel-h">
              <h2>
                <Icon name="detail" /> 판정 근거
              </h2>
            </div>
            <dl className="rows" style={{ margin: 0 }}>
              <Row label="현재 정책금리" value={`${data.policyRate.current.toFixed(2)}%`} />
              <Row
                label="목표 레인지"
                value={`${data.policyRate.targetRangeLower.toFixed(2)}% ~ ${data.policyRate.targetRangeUpper.toFixed(2)}%`}
              />
              <Row label="최근 6개월 변화폭" value={`${(data.direction.delta6m * 6).toFixed(2)}%p`} />
              <Row label="근원 CPI (YoY)" value={`${data.cpi.yoy.toFixed(2)}%`} />
              <Row
                label="사용된 사이클 범위"
                value={data.cycleContext.completedCycles
                  .slice(-3)
                  .map((c) => c.peak.slice(0, 4))
                  .join(", ")}
              />
            </dl>
          </section>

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

          <IndicatorPanels />
          <AssetStatsTable />

          <details className="panel span-12">
            <summary>이 지표는 어떻게 계산되나요?</summary>
            <div className="prose">
              <p>
                레벨 스코어는 최근 완결된 경기 사이클들의 정책금리 최고/최저값 범위 안에서 현재
                금리가 어디에 위치하는지를 0~100 사이 값으로 나타냅니다.
              </p>
              <p>
                방향/속도는 최근 6개월간 정책금리가 월평균 얼마나 빠르게 변했는지를 계산한
                값이며, 이 값을 근거로 상승/하락/보합과 속도 라벨을 정합니다.
              </p>
              <p>
                이 서비스는 국면을 딱 잘라 확정 판정하지 않고, 연속적인 두 축 위의 위치와
                궤적으로만 표현합니다.
              </p>
            </div>
          </details>
        </div>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="num">{value}</dd>
    </div>
  );
}
