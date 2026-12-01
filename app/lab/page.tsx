"use client";

import { useRateClock } from "@/lib/client/useRateClock";
import { cyclePathFromResult } from "@/lib/rate-clock/cyclePath";
import { zoneForAngle } from "@/lib/rate-clock/cycleZones";
import { RateClockFace } from "@/components/RateClockFace";
import { DraftRadar } from "@/components/cycle-drafts/DraftRadar";
import { DraftRing } from "@/components/cycle-drafts/DraftRing";
import { DraftGauge } from "@/components/cycle-drafts/DraftGauge";

/** 사이클 표현 리디자인 시안 비교 페이지 (선택 후 홈에 반영하고 이 페이지는 지운다) */
export default function CycleLabPage() {
  const { data, error, loading } = useRateClock();
  if (loading) return <p className="state">불러오는 중…</p>;
  if (error || !data) return <p className="state">데이터를 불러오지 못했습니다. ({error})</p>;

  const cycle = cyclePathFromResult(data.trajectory, {
    asOf: data.asOf,
    levelScore: data.levelScore,
    delta6m: data.direction.delta6m,
    ...data.policyMove,
  });
  const props = { path: cycle.points, signals: cycle.signals, policyRate: data.policyRate.current };
  const zone = zoneForAngle(cycle.points[cycle.points.length - 1]?.angle ?? 270);

  const drafts = [
    {
      key: "A",
      title: "시안 A · 레이더 나침반",
      ref: "참고: 레이더 HUD, 헤딩 계기판",
      desc: "6구간을 어두운 부채꼴로 나누고 지금 구간만 차오르듯 강조. 가운데 흰 화살표가 나침반처럼 지금 방향을 가리키고 레이더 빔이 퍼져요. 가장 단순하고 '어디를 가리키는지'가 바로 읽혀요.",
      node: <DraftRadar {...props} />,
    },
    {
      key: "B",
      title: "시안 B · 세그먼트 진행 링",
      ref: "참고: Halb Berlin 플레이어, Opal 순환 다이어그램",
      desc: "굵은 링이 이번 사이클에서 지나온 만큼 차오르고, 지금 지점을 밝은 선이 가로질러요. 바깥 링의 화살표와 인상기/인하기 글씨로 순환 방향을 보여주고, 가운데 헤딩 삼각형이 방향을 가리켜요.",
      node: <DraftRing {...props} />,
    },
    {
      key: "C",
      title: "시안 C · 인포그래픽 게이지",
      ref: "참고: 번호 배지 인포그래픽, 계기판 바늘",
      desc: "6구간을 선명한 색 블록과 01~06 번호 배지로 크게 보여주고, 지금 블록만 튀어나와 빛나요. 가운데 계기판 바늘이 지금 위치를 가리키고, 안쪽 호가 사이클 진행을 보여줘요. 설명형에 가장 가까워요.",
      node: <DraftGauge {...props} />,
    },
  ];

  return (
    <>
      <header className="page-h">
        <div>
          <h1>사이클 표현 시안</h1>
          <p>
            같은 실데이터(지금 {zone.from}→{zone.to} {zone.name})로 그린 시안이에요. 마음에 드는 것을 골라 주세요.
          </p>
        </div>
        <span className="pill warn">비교용 임시 페이지</span>
      </header>

      <div className="dash">
        {drafts.map((d) => (
          <section key={d.key} className="panel span-6 draft">
            <div className="panel-h">
              <h2>{d.title}</h2>
              <span className="muted small">{d.ref}</span>
            </div>
            <div className="draft-stage">{d.node}</div>
            <p className="muted">{d.desc}</p>
          </section>
        ))}
        <section className="panel span-6 draft">
          <div className="panel-h">
            <h2>현재 버전 (비교용)</h2>
            <span className="muted small">나선 궤적</span>
          </div>
          <div className="draft-stage">
            <RateClockFace path={cycle.points} signals={cycle.signals} policyRate={data.policyRate.current} levelScore={data.levelScore} />
          </div>
          <p className="muted">지금 쓰고 있는 나선형이에요. 지나온 길은 자세하지만 지금 위치가 한눈에 덜 들어와요.</p>
        </section>
      </div>
    </>
  );
}
