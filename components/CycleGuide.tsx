import {
  ASSETS,
  ASSET_GUIDE,
  CYCLE_ZONES,
  STANCE_LABEL,
  buildJourney,
  nextZone,
  zoneForAngle,
  type AssetKey,
} from "@/lib/rate-clock/cycleZones";
import type { AssetStat, AssetStats } from "@/lib/rate-clock/assetStats";

const fmtPct = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;
import type { CyclePathPoint, CycleSignal } from "@/lib/rate-clock/cyclePath";

interface Props {
  /** 사이클 시작부터 지금까지 시계판 위치 (마지막 = 지금) */
  path: CyclePathPoint[];
  signals: CycleSignal[];
  /** 마지막 점이 실제 "지금"이면 true, 과거 사이클·되감기 중이면 false */
  live?: boolean;
  /** 과거 구간별 실제 자산 성과 (미국 자료). 없으면 이론만 보여준다. */
  assetStats?: AssetStats;
  /** 자산 성과가 다른 나라 자료일 때 붙이는 안내 */
  assetStatsNote?: string;
}

const ym = (d: string) => d.replace("-", ".");
const assetLabel = (k: AssetKey) => ASSETS.find((a) => a.key === k)?.label ?? k;

/** 사이클 위치 안내: 지금 가까운 구간, 지나온 구간들, 역행 신호, A~F 전체 구간 설명 */
export function CycleGuide({ path, signals, live = true, assetStats, assetStatsNote }: Props) {
  const now = path[path.length - 1];
  const zone = zoneForAngle(now?.angle ?? 270);
  const next = nextZone(zone);
  const journey = buildJourney(path);
  const holding = now?.held;
  const guide = ASSET_GUIDE[zone.key];
  const nextGuide = ASSET_GUIDE[next.key];
  const stats = assetStats?.zones[zone.key];
  const ranked = stats
    ? (Object.entries(stats).filter(([, v]) => v) as [AssetKey, AssetStat][]).sort((a, b) => b[1].annual - a[1].annual)
    : [];
  const theoryRank = ranked.findIndex(([k]) => k === guide.flowTo) + 1;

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
        <p className="muted small">
          시계 방향으로 이어지는 다음 구간: <b style={{ color: next.color }}>{next.from}→{next.to}</b> {next.name}
        </p>
        {holding && live && (
          <p className="muted small">
            최근에는 금리가 순환 방향으로 더 나아가지 않아 위치를 그대로 두고 있어요.
          </p>
        )}
      </div>

      <div>
        <h3 className="guide-h">자산 가이드 (코스톨라니 달걀)</h3>
        <div className="flow" style={{ ["--z" as string]: zone.color }}>
          <div className="flow-row">
            <span className="flow-chip out">{assetLabel(guide.flowFrom)}</span>
            <span className="flow-arrow" aria-hidden="true">
              <i />
            </span>
            <span className="sr-only">에서</span>
            <span className="flow-chip in">{assetLabel(guide.flowTo)}</span>
            <span className="muted small">자금 이동</span>
          </div>
          <p className="small">{guide.flowNote}</p>
        </div>
        <ul className="assets">
          {ASSETS.map((a) => {
            const g = guide.assets[a.key];
            return (
              <li key={a.key} className={`asset ${g.stance}`}>
                <span className="asset-name">{a.label}</span>
                <span className={`stance ${g.stance}`}>{STANCE_LABEL[g.stance]}</span>
                <span className="asset-note">{g.note}</span>
                {stats?.[a.key] && (
                  <span className={`asset-past${assetStats?.best[zone.key] === a.key ? " best" : ""}`}>
                    과거 이 구간 연 {fmtPct(stats[a.key]!.annual)}
                    <span className="muted"> · {stats[a.key]!.months}개월 · 상승 {stats[a.key]!.winRate}%</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {stats && theoryRank > 0 && (
          <div className={`verify ${theoryRank === 1 ? "ok" : theoryRank <= 2 ? "mid" : "bad"}`}>
            <b>실제 검증</b>{" "}
            {assetStats!.from.replace("-", ".")}~{assetStats!.to.replace("-", ".")} 미국 자료로 보면, 이 구간에서 이론상 자금이 들어가는{" "}
            <b>{assetLabel(guide.flowTo)}</b>의 성과는 4개 자산 중 <b>{theoryRank}위</b>였어요
            {theoryRank === 1 ? " — 이론과 일치해요." : ` — 실제로는 ${assetLabel(ranked[0][0])}이(가) 가장 좋았어요.`}
            <span className="muted small"> 주식은 나스닥, 채권은 10년 국채 금리로 추정, 부동산은 케이스-실러, 예금은 3개월 국채 금리예요. 배당·세금 제외, 과거 성과가 미래를 보장하지 않아요.</span>
            {assetStatsNote && <span className="muted small"> {assetStatsNote}</span>}
          </div>
        )}
        <p className="muted small" style={{ marginTop: 8 }}>
          이론상 순서: 예금 → 채권 → 부동산 → 주식 → 예금. 다음 구간({next.from}→{next.to})에서는{" "}
          <b>
            {assetLabel(nextGuide.flowFrom)} → {assetLabel(nextGuide.flowTo)}
          </b>
          {nextGuide.flowFrom === guide.flowFrom && nextGuide.flowTo === guide.flowTo ? " 흐름이 이어져요." : " 흐름이 시작돼요."}
        </p>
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
