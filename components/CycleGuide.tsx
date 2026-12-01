import type { TrajectoryPoint } from "@/lib/rate-clock/trajectory";
import { CYCLE_ZONES, buildJourney, clockAngle, nextZone, zoneForAngle } from "@/lib/rate-clock/cycleZones";

interface Props {
  trajectory: TrajectoryPoint[];
  current: { levelScore: number; delta6m: number };
}

const ym = (d: string) => d.replace("-", ".");
const zoneIndex = (key: string) => CYCLE_ZONES.findIndex((z) => z.key === key);

/** 사이클 위치 안내: 지금 가까운 구간, 지나온 구간들, A~F 전체 구간 설명 */
export function CycleGuide({ trajectory, current }: Props) {
  const zone = zoneForAngle(clockAngle(current.levelScore, current.delta6m));
  const next = nextZone(zone);
  const journey = buildJourney(trajectory ?? []);
  // 궤적 마지막 달과 현재 구간이 다르면 현재를 마지막 구간으로 덧붙인다.
  if (journey.length === 0 || journey[journey.length - 1].zone.key !== zone.key) {
    journey.push({ zone, from: "지금", to: "지금", months: 0 });
  }

  return (
    <div className="guide">
      <div className="zone-now" style={{ ["--z" as string]: zone.color }}>
        <div className="split" style={{ gap: 8 }}>
          <span className="muted small">지금 위치에 가까운 구간</span>
          <span className={`pill ${zone.half === "호황기" ? "heat" : "acc"}`}>{zone.half}</span>
        </div>
        <div className="zone-title">
          <span className="zone-letters">
            {zone.from}→{zone.to}
          </span>
          <b>{zone.name}</b>
        </div>
        <p>{zone.desc}</p>
        <p className="muted small">
          달걀이론 참고 · {zone.theory}
        </p>
        <p className="muted small">
          시계 방향으로 이어지는 다음 구간: <b style={{ color: next.color }}>{next.from}→{next.to}</b> {next.name}
        </p>
      </div>

      <div>
        <h3 className="guide-h">지나온 길</h3>
        <ol className="journey">
          {journey.map((s, i) => {
            const prev = journey[i - 1];
            const back = prev && (zoneIndex(s.zone.key) - zoneIndex(prev.zone.key) + 6) % 6 === 5;
            const isNow = i === journey.length - 1;
            return (
              <li key={`${s.from}-${i}`} className={isNow ? "now" : undefined} style={{ ["--z" as string]: s.zone.color }}>
                <span className="j-dot" />
                <span className="j-date num">
                  {s.from === "지금" ? "지금" : `${ym(s.from)}${s.to !== s.from ? ` – ${ym(s.to)}` : ""}`}
                </span>
                <span className="j-name">
                  <b>
                    {s.zone.from}→{s.zone.to}
                  </b>{" "}
                  {s.zone.name}
                </span>
                {isNow ? <span className="pill acc">지금</span> : back ? <span className="pill warn" title="이전 구간으로 되돌아감">↺</span> : <span />}
              </li>
            );
          })}
        </ol>
      </div>

      <div>
        <h3 className="guide-h">구간 안내 (코스톨라니 달걀)</h3>
        <div className="zone-grid">
          {CYCLE_ZONES.map((z) => (
            <div key={z.key} className={`zone-item${z.key === zone.key ? " on" : ""}`} style={{ ["--z" as string]: z.color }} title={`${z.desc} (${z.theory})`}>
              <span className="j-dot" />
              <b>
                {z.from}→{z.to}
              </b>
              <span>{z.name}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="muted small">
        구간은 코스톨라니 달걀이론의 일반적인 설명에 현재 위치를 비춰 본 참고 안내예요. 국면을 확정하는 판정이나 투자 권유가 아니에요.
      </p>
    </div>
  );
}
