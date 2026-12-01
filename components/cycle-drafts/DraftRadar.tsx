import { CYCLE_POINTS, CYCLE_ZONES, zoneForAngle } from "@/lib/rate-clock/cycleZones";
import type { CyclePathPoint, CycleSignal } from "@/lib/rate-clock/cyclePath";
import { arc, band, lapInfo, polar, wedge } from "./geo";

export interface DraftProps {
  path: CyclePathPoint[];
  signals: CycleSignal[];
  policyRate: number;
}

const S = 420;
const C = S / 2;

/**
 * 시안 A — 레이더 나침반.
 * 6개 구간을 어두운 부채꼴로 나누고, 지금 구간만 붉게 차오르듯 강조 + 바깥 테두리에 굵은 빛 호.
 * 가운데 흰 화살표가 나침반처럼 지금 방향을 가리키고, 레이더 빔이 그 방향으로 퍼진다.
 * 이번 사이클 진행은 얇은 빛 호로 테두리 안쪽에 표시.
 */
export function DraftRadar({ path, signals, policyRate }: DraftProps) {
  const lap = lapInfo(path);
  const zone = zoneForAngle(lap.now);
  const R_OUT = 168;
  const R_SECT = 150;
  const R_HUB = 46;
  const tip = polar(C, C, lap.now, R_SECT - 4);

  return (
    <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`시안 A 레이더 나침반: 지금 ${zone.from}→${zone.to} ${zone.name}`} className="draft-svg">
      <defs>
        <radialGradient id="raBg" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0b1322" />
          <stop offset="100%" stopColor="#02050b" />
        </radialGradient>
        <radialGradient id="raSect" cx="50%" cy="50%" r="50%">
          <stop offset="30%" stopColor={zone.color} stopOpacity={0} />
          <stop offset="100%" stopColor={zone.color} stopOpacity={0.55} />
        </radialGradient>
        <radialGradient id="raBeam" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7fb4ff" stopOpacity={0.35} />
          <stop offset="100%" stopColor="#7fb4ff" stopOpacity={0} />
        </radialGradient>
        <filter id="raGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      {/* 원판 */}
      <circle cx={C} cy={C} r={R_OUT + 10} fill="url(#raBg)" />
      <circle cx={C} cy={C} r={R_OUT + 10} fill="none" stroke="#4f8dff" strokeOpacity={0.55} strokeWidth={1.5} />
      {[60, 95, 125].map((r) => (
        <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="#9fb4d8" strokeOpacity={0.09} />
      ))}

      {/* 구간 부채꼴 */}
      {CYCLE_ZONES.map((z) => {
        const on = z.key === zone.key;
        return (
          <g key={z.key}>
            <path d={band(C, C, R_HUB + 8, R_SECT, z.start + 1.2, 57.6)} fill={on ? "url(#raSect)" : "#ffffff"} fillOpacity={on ? 1 : 0.025} />
            <path d={arc(C, C, R_OUT, z.start + 1.2, 57.6)} fill="none" stroke={z.color} strokeOpacity={on ? 1 : 0.22} strokeWidth={on ? 6 : 3} strokeLinecap="round" />
            {on && <path d={arc(C, C, R_OUT, z.start + 1.2, 57.6)} fill="none" stroke={z.color} strokeWidth={10} opacity={0.6} filter="url(#raGlow)" />}
            {(() => {
              const p = polar(C, C, z.start + 30, 112);
              return (
                <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={on ? 14 : 12} fontWeight={on ? 700 : 500} fill={on ? "#fff" : "#8b94a9"}>
                  {z.short}
                </text>
              );
            })()}
          </g>
        );
      })}

      {/* 구간 경계선 + A~F */}
      {CYCLE_POINTS.map((p) => {
        const a = polar(C, C, p.angle, R_HUB + 8);
        const b = polar(C, C, p.angle, R_OUT + 10);
        const l = polar(C, C, p.angle, R_OUT + 26);
        return (
          <g key={p.letter}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#02050b" strokeWidth={3} />
            <text x={l.x} y={l.y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="var(--fg)">
              {p.letter}
            </text>
          </g>
        );
      })}

      {/* 이번 사이클 진행 (얇은 빛 호) */}
      <path d={arc(C, C, R_SECT + 6, lap.start, lap.sweep)} fill="none" stroke="#9cc3ff" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="2 4" />
      {(() => {
        const s = polar(C, C, lap.start, R_SECT + 6);
        return <circle cx={s.x} cy={s.y} r={3.5} fill="#02050b" stroke="#9cc3ff" strokeWidth={1.5} />;
      })()}

      {/* 레이더 빔 + 나침반 화살표 */}
      <path d={wedge(C, C, R_SECT, lap.now - 14, 28)} fill="url(#raBeam)" />
      <line x1={C} y1={C} x2={tip.x} y2={tip.y} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.2} />
      <circle cx={tip.x} cy={tip.y} r={5} fill="#fff" />
      <circle cx={C} cy={C} r={R_HUB} fill="#050a14" stroke="#4f8dff" strokeOpacity={0.6} />
      <circle cx={C} cy={C} r={R_HUB - 8} fill="none" stroke="#4f8dff" strokeOpacity={0.3} strokeDasharray="2 3" />
      <g transform={`translate(${C} ${C}) rotate(${lap.now})`}>
        <path d="M 0 -26 L 15 12 L 0 4 L -15 12 Z" fill="#fff" />
      </g>

      {signals.length > 0 && (
        <text x={C} y={S - 4} textAnchor="middle" fontSize={11} fill="var(--warn)">
          ! {signals[signals.length - 1].date.replace("-", ".")} 역행 신호
        </text>
      )}
      <text x={18} y={26} fontSize={12} fill="var(--muted)">
        정책금리 <tspan fill="var(--fg)" fontWeight={700} fontSize={15}>{policyRate.toFixed(2)}%</tspan>
      </text>
    </svg>
  );
}
