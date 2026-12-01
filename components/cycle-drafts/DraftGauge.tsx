import { CYCLE_POINTS, CYCLE_ZONES, zoneForAngle } from "@/lib/rate-clock/cycleZones";
import { arc, band, lapInfo, polar } from "./geo";
import type { DraftProps } from "./DraftRadar";

const S = 480;
const C = S / 2;
const R0 = 104;
const R1 = 148;
const HUB = 86;

// 사이클 순서대로 번호 (저점 통과 → 회복이 01)
const ORDER = ["DE", "EF", "FA", "AB", "BC", "CD"];

function hexagon(r: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

/**
 * 시안 C — 인포그래픽 게이지.
 * 6구간을 선명한 색 블록 + 번호 배지(01~06)로 크게 보여주고, 지금 구간 블록만 튀어나와 빛난다.
 * 가운데는 계기판처럼 바늘이 지금 위치를 가리키고, 안쪽 얇은 호가 이번 사이클 진행을 보여준다.
 */
export function DraftGauge({ path, signals, policyRate }: DraftProps) {
  const lap = lapInfo(path);
  const zone = zoneForAngle(lap.now);
  const needleTip = polar(C, C, lap.now, R0 - 4);
  const needleTail = polar(C, C, lap.now + 180, 16);
  const textBelow = !(lap.now > 90 && lap.now < 270);

  return (
    <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`시안 C 인포그래픽 게이지: 지금 ${zone.from}→${zone.to} ${zone.name}`} className="draft-svg">
      <defs>
        <filter id="gaGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <radialGradient id="gaHub" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#1a2234" />
          <stop offset="100%" stopColor="#06080f" />
        </radialGradient>
        <filter id="gaShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#000" floodOpacity="0.5" />
        </filter>
      </defs>

      {/* 색 블록 */}
      {CYCLE_ZONES.map((z) => {
        const on = z.key === zone.key;
        const d = band(C, C, R0, on ? R1 + 14 : R1, z.start + 1.5, 57);
        return (
          <g key={z.key}>
            {on && <path d={d} fill={z.color} opacity={0.65} filter="url(#gaGlow)" />}
            <path d={d} fill={z.color} fillOpacity={on ? 1 : 0.28} />
          </g>
        );
      })}

      {/* 구간 사이 진행 방향 화살표 + 지점 문자 */}
      {CYCLE_POINTS.map((p) => {
        const m = polar(C, C, p.angle, (R0 + R1) / 2);
        const l = polar(C, C, p.angle, R1 + 26);
        return (
          <g key={p.letter}>
            <g transform={`translate(${m.x} ${m.y}) rotate(${p.angle})`}>
              <path d="M -2 -5 L 3 0 L -2 5" fill="none" stroke="var(--fg)" strokeOpacity={0.7} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            </g>
            <text x={l.x} y={l.y + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--muted)">
              {p.letter}
            </text>
          </g>
        );
      })}

      {/* 번호 배지 */}
      {CYCLE_ZONES.map((z) => {
        const on = z.key === zone.key;
        const p = polar(C, C, z.start + 30, R1 + 58);
        const n = String(ORDER.indexOf(z.key) + 1).padStart(2, "0");
        return (
          <g key={z.key} transform={`translate(${p.x} ${p.y})`} opacity={on ? 1 : 0.75}>
            <polygon points={hexagon(on ? 25 : 21)} fill={on ? z.color : "var(--surface-solid)"} stroke={z.color} strokeWidth={2} />
            <text y={5} textAnchor="middle" fontSize={on ? 15 : 13} fontWeight={700} fill={on ? "#0b0f1a" : z.color} style={{ fontFamily: "var(--font-num)" }}>
              {n}
            </text>
            <text y={on ? 42 : 37} textAnchor="middle" fontSize={on ? 13 : 11.5} fontWeight={on ? 700 : 500} fill={on ? "var(--fg)" : "var(--muted)"}>
              {z.short}
            </text>
          </g>
        );
      })}

      {/* 가운데 계기판 */}
      <circle cx={C} cy={C} r={HUB} fill="url(#gaHub)" stroke="var(--line-strong)" filter="url(#gaShadow)" />
      {Array.from({ length: 60 }, (_, i) => i * 6).map((a) => {
        const o = polar(C, C, a, HUB - 4);
        const n = polar(C, C, a, HUB - (a % 30 === 0 ? 12 : 8));
        return <line key={a} x1={n.x} y1={n.y} x2={o.x} y2={o.y} stroke="var(--line-strong)" strokeWidth={a % 30 === 0 ? 1.6 : 0.8} />;
      })}
      {/* 이번 사이클 진행 호 */}
      <path d={arc(C, C, HUB + 9, lap.start, lap.sweep)} fill="none" stroke={zone.color} strokeWidth={3} strokeLinecap="round" opacity={0.85} />
      {(() => {
        const s = polar(C, C, lap.start, HUB + 9);
        return <circle cx={s.x} cy={s.y} r={3.5} fill="var(--surface-solid)" stroke={zone.color} strokeWidth={1.5} />;
      })()}

      {/* 바늘 */}
      <line x1={needleTail.x} y1={needleTail.y} x2={needleTip.x} y2={needleTip.y} stroke={zone.color} strokeWidth={8} opacity={0.35} filter="url(#gaGlow)" />
      <line x1={needleTail.x} y1={needleTail.y} x2={needleTip.x} y2={needleTip.y} stroke="#fff" strokeWidth={3} strokeLinecap="round" />
      <circle cx={C} cy={C} r={9} fill="#fff" />
      <circle cx={C} cy={C} r={4} fill={zone.color} />

      <text x={C} y={textBelow ? C + 40 : C - 44} textAnchor="middle" fontSize={26} fontWeight={600} fill="var(--fg)" style={{ fontFamily: "var(--font-num)", letterSpacing: "-0.03em" }}>
        {policyRate.toFixed(2)}%
      </text>
      <text x={C} y={textBelow ? C + 58 : C - 26} textAnchor="middle" fontSize={11} fontWeight={600} fill={zone.color}>
        {zone.from}→{zone.to} {zone.short}
      </text>

      {signals.length > 0 && (
        <text x={8} y={18} textAnchor="start" fontSize={11} fill="var(--warn)">
          ! {signals[signals.length - 1].date.replace("-", ".")} 역행 신호
        </text>
      )}
    </svg>
  );
}
