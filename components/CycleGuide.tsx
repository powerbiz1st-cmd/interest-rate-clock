import { CYCLE_ZONES, buildJourney, nextZone, zoneForAngle } from "@/lib/rate-clock/cycleZones";
import type { CyclePathPoint, CycleSignal } from "@/lib/rate-clock/cyclePath";

interface Props {
  /** 사이클 시작부터 지금까지 시계판 위치 (마지막 = 지금) */
  path: CyclePathPoint[];
  signals: CycleSignal[];
  /** 마지막 점이 실제 "지금"이면 true, 과거 사이클·되감기 중이면 false */
  live?: boolean;
}

const ym = (d: string) => d.replace("-", ".");

/** 사이클 위치 안내: 지금 가까운 구간, 지나온 구간들, 역행 신호, A~F 전체 구간 설명 */
export function CycleGuide({ path, signals, live = true }: Props) {
  const now = path[path.length - 1];
  const zone = zoneForAngle(now?.angle ?? 270);
  const next = nextZone(zone);
  const journey = buildJourney(path);
  const holding = now?.held;

  return (
    <div className="guide">
      <div className="zone-now" style={{ ["--z" as string]: zone.color }}>
        <div className="split" style={{ gap: 8 }}>
          <span className="muted small">{live ? "지금 위치에 가까운 구간" : `${ym(now?.date ?? "")} 위치에 가까운 구간`}</span>
          <span className={`pill ${zone.half === "호황기" ? "heat" : "acc"}`}>
            {now?.side === "falling" ? "금리 인하기" : "금리 인상기"} · {zone.half}
          </span>
        </div>
        <div className="zone-title">
          <span className="zone-letters">
            {zone.from}→{zone.to}
          </span>
          <b>{zone.name}</b>
        </div>
        <p>{zone.desc}</p>
        <p className="muted small">달걀이론 참고 · {zone.theory}</p>
        <p className="muted small">
          시계 방향으로 이어지는 다음 구간: <b style={{ color: next.color }}>{next.from}→{next.to}</b> {next.name}
        </p>
        {holding && live && (
          <p className="muted small">
            최근에는 금리가 순환 방향으로 더 나아가지 않아 위치를 그대로 두고 있어요.
          </p>
        )}
      </div>

      {signals.length > 0 && (
        <div>
          <h3 className="guide-h">역행 신호</h3>
          <ul className="signals">
            {signals.map((s) => (
              <li key={s.date + s.kind}>
                <span className="sig-mark">!</span>
                <span className="num muted small">{ym(s.date)}</span>
                <span>{s.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className="guide-h">지나온 길</h3>
        <ol className="journey">
          {journey.map((s, i) => {
            const isNow = i === journey.length - 1;
            return (
              <li key={`${s.from}-${i}`} className={isNow ? "now" : undefined} style={{ ["--z" as string]: s.zone.color }}>
                <span className="j-dot" />
                <span className="j-date num">
                  {ym(s.from)}
                  {s.to !== s.from ? ` – ${ym(s.to)}` : ""}
                </span>
                <span className="j-name">
                  <b>
                    {s.zone.from}→{s.zone.to}
                  </b>{" "}
                  {s.zone.name}
                </span>
                {isNow ? <span className="pill acc">{live ? "지금" : "여기"}</span> : <span />}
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
        위치는 연준의 마지막 결정 방향(인상기/인하기)과 금리 수준으로 정해 시계 방향으로만 나아가요. 동결 중에는 제자리에 있고, 순환과 반대인
        결정은 위치를 되돌리지 않고 역행 신호로 보여줘요. 구간은 달걀이론에 비춰 본 참고 안내이며 국면 확정 판정이나 투자 권유가 아니에요.
      </p>
    </div>
  );
}
