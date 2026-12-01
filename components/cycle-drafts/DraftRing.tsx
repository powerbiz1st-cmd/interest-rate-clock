import { CYCLE_POINTS, CYCLE_ZONES, zoneForAngle } from "@/lib/rate-clock/cycleZones";
import { arc, band, fwd, lapInfo, polar } from "./geo";
import type { DraftProps } from "./DraftRadar";

const S = 460;
const C = S / 2;
const R0 = 120; // 진행 링 안쪽
const R1 = 168; // 진행 링 바깥
const RO = 200; // 바깥 안내 링

/**
 * 시안 B — 세그먼트 진행 링.
 * 굵은 링을 6구간으로 나누고, 이번 사이클이 지나온 만큼만 빛이 차오른다 (지금에 가까울수록 밝게).
 * 지금 지점은 링을 가로지르는 밝은 선으로 표시. 바깥 얇은 링에는 반원 이름(인상기/인하기)과
 * 진행 방향 화살표. 가운데는 지금 방향을 가리키는 헤딩 표시 + 금리.
 */
export function DraftRing({ path, signals, policyRate }: DraftProps) {
  const lap = lapInfo(path);
  const zone = zoneForAngle(lap.now);
  const lineIn = polar(C, C, lap.now, R0 - 6);
  const lineOut = polar(C, C, lap.now, R1 + 18);
  const nowLabel = polar(C, C, lap.now, R1 + 34);
  const lastDate = path[path.length - 1]?.date ?? "";

  // 진행 구간을 3° 조각으로 나눠 지금에 가까울수록 진하게
  const slices: { a: number; s: number; o: number; color: string }[] = [];
  for (let d = 0; d < lap.sweep; d += 3) {
    const a = lap.start + d;
    const s = Math.min(3.2, lap.sweep - d);
    slices.push({ a, s, o: 0.18 + 0.82 * ((d + s) / Math.max(lap.sweep, 1)) ** 1.6, color: zoneForAngle(a + s / 2).color });
  }

  const arrows = [
    { angle: 0, rot: 0 },
    { angle: 90, rot: 90 },
    { angle: 180, rot: 180 },
    { angle: 270, rot: 270 },
  ];
  const topPath = (() => {
    const p0 = polar(C, C, 290, RO + 8);
    const p1 = polar(C, C, 70, RO + 8);
    return `M ${p0.x} ${p0.y} A ${RO + 8} ${RO + 8} 0 0 1 ${p1.x} ${p1.y}`;
  })();
  const bottomPath = (() => {
    const p0 = polar(C, C, 250, RO + 18);
    const p1 = polar(C, C, 110, RO + 18);
    return `M ${p0.x} ${p0.y} A ${RO + 18} ${RO + 18} 0 0 0 ${p1.x} ${p1.y}`;
  })();

  return (
    <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`시안 B 세그먼트 링: 지금 ${zone.from}→${zone.to} ${zone.name}`} className="draft-svg">
      <defs>
        <path id="rgTop" d={topPath} />
        <path id="rgBottom" d={bottomPath} />
        <filter id="rgGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <radialGradient id="rgHub" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#141b2b" />
          <stop offset="100%" stopColor="#05070d" />
        </radialGradient>
      </defs>

      {/* 바깥 안내 링 (화살표 자리만 비움) */}
      {[0, 90, 180, 270].map((a) => (
        <path key={a} d={arc(C, C, RO, a + 7, 76)} fill="none" stroke="var(--line-strong)" strokeWidth={1.2} />
      ))}
      {arrows.map((ar) => {
        const p = polar(C, C, ar.angle, RO);
        return (
          <g key={ar.angle} transform={`translate(${p.x} ${p.y})`}>
            <circle r={13} fill="var(--surface-solid)" stroke="var(--line-strong)" />
            <path d="M -4 0 L 4 0 M 1 -3.5 L 4.5 0 L 1 3.5" transform={`rotate(${ar.rot})`} stroke="var(--fg)" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
      <text fontSize={12} letterSpacing="0.14em" fill="var(--heat)" fontWeight={600}>
        <textPath href="#rgTop" startOffset="50%" textAnchor="middle">
          금리 인상기 · 호황기
        </textPath>
      </text>
      <text fontSize={12} letterSpacing="0.14em" fill="var(--accent)" fontWeight={600}>
        <textPath href="#rgBottom" startOffset="50%" textAnchor="middle">
          금리 인하기 · 불황기
        </textPath>
      </text>

      {/* 진행 링: 바탕 6구간 */}
      {CYCLE_ZONES.map((z) => (
        <path key={z.key} d={band(C, C, R0, R1, z.start + 0.8, 58.4)} fill="var(--surface-3)" />
      ))}
      {/* 지나온 만큼 차오름 */}
      {slices.map((s, i) => (
        <path key={i} d={band(C, C, R0, R1, s.a, s.s)} fill={s.color} fillOpacity={s.o} />
      ))}
      {/* 구간 사이 틈 */}
      {CYCLE_POINTS.map((p) => {
        const a = polar(C, C, p.angle, R0 - 1);
        const b = polar(C, C, p.angle, R1 + 1);
        const l = polar(C, C, p.angle, R0 - 14);
        return (
          <g key={p.letter}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--bg)" strokeWidth={4} />
            <text x={l.x} y={l.y + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--muted)">
              {p.letter}
            </text>
          </g>
        );
      })}
      {/* 구간 이름 */}
      {CYCLE_ZONES.map((z) => {
        const p = polar(C, C, z.start + 30, (R0 + R1) / 2);
        const on = z.key === zone.key;
        const passed = fwd(lap.start, z.start + 30) <= lap.sweep;
        return (
          <text key={z.key} x={p.x} y={p.y + 4} textAnchor="middle" fontSize={on ? 14 : 12} fontWeight={on ? 700 : 500} fill={on || passed ? "#fff" : "var(--muted)"} style={{ paintOrder: "stroke" }} stroke="rgba(0,0,0,0.35)" strokeWidth={on ? 3 : 0}>
            {z.short}
          </text>
        );
      })}

      {/* 시작점 */}
      {(() => {
        const p = polar(C, C, lap.start, R0 - 2);
        const l = polar(C, C, lap.start + 13, R1 + 12);
        return (
          <g>
            <circle cx={p.x} cy={p.y} r={3} fill="var(--fg)" />
            <text x={l.x} y={l.y + 3} textAnchor="middle" fontSize={10} fill="var(--muted)">
              {lap.startDate.replace("-", ".")} 시작
            </text>
          </g>
        );
      })()}

      {/* 지금: 링을 가로지르는 밝은 선 */}
      <line x1={lineIn.x} y1={lineIn.y} x2={lineOut.x} y2={lineOut.y} stroke="#7fe7ff" strokeWidth={6} opacity={0.6} filter="url(#rgGlow)" />
      <line x1={lineIn.x} y1={lineIn.y} x2={lineOut.x} y2={lineOut.y} stroke="#bff5ff" strokeWidth={2} />
      <text x={nowLabel.x} y={nowLabel.y + 4} textAnchor={lap.now < 180 ? "start" : "end"} fontSize={13} fontWeight={700} fill="var(--fg)">
        지금 <tspan fontSize={11} fontWeight={500} fill="var(--muted)">{lastDate.replace("-", ".")}</tspan>
      </text>

      {/* 가운데 헤딩 표시 */}
      <circle cx={C} cy={C} r={R0 - 30} fill="url(#rgHub)" stroke="var(--line)" />
      <circle cx={C} cy={C} r={R0 - 40} fill="none" stroke="var(--line-strong)" strokeDasharray="1 5" />
      <g transform={`translate(${C} ${C}) rotate(${lap.now})`}>
        <path d={`M 0 ${-(R0 - 33)} L 9 ${-(R0 - 50)} L -9 ${-(R0 - 50)} Z`} fill="#bff5ff" />
      </g>
      <text x={C} y={C - 10} textAnchor="middle" fontSize={12} fontWeight={700} fill={zone.color}>
        {zone.from}→{zone.to} · {zone.short}
      </text>
      <text x={C} y={C + 20} textAnchor="middle" fontSize={30} fontWeight={600} fill="var(--fg)" style={{ fontFamily: "var(--font-num)", letterSpacing: "-0.03em" }}>
        {policyRate.toFixed(2)}%
      </text>
      <text x={C} y={C + 38} textAnchor="middle" fontSize={10.5} fill="var(--muted)">
        현재 정책금리
      </text>
      {signals.length > 0 && (
        <text x={nowLabel.x} y={nowLabel.y + 21} textAnchor={lap.now < 180 ? "start" : "end"} fontSize={10.5} fill="var(--warn)">
          ! {signals[signals.length - 1].date.replace("-", ".")} 역행 신호
        </text>
      )}
    </svg>
  );
}
