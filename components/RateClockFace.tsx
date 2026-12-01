import type { TrajectoryPoint } from "@/lib/rate-clock/trajectory";
import { CYCLE_POINTS, CYCLE_ZONES, clockAngle, zoneForAngle } from "@/lib/rate-clock/cycleZones";

const W = 500;
const H = 440;
const CX = W / 2;
const CY = H / 2;
const R = 142; // 시계판(현재 위치가 놓이는 원) 반지름
const BAND_IN = R + 8; // 구간 색 띠 안쪽
const BAND_OUT = R + 22; // 구간 색 띠 바깥
const SPIRAL_START = 82; // 가장 오래된 궤적이 놓이는 반지름 (중앙 수치와 겹치지 않게)

interface Props {
  trajectory: TrajectoryPoint[];
  current: { levelScore: number; delta6m: number; policyRate: number };
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const pt = (deg: number, r: number) => ({ x: CX + r * Math.sin(rad(deg)), y: CY - r * Math.cos(rad(deg)) });

function arcBand(a0: number, a1: number, r0: number, r1: number) {
  const p0 = pt(a0, r1);
  const p1 = pt(a1, r1);
  const p2 = pt(a1, r0);
  const p3 = pt(a0, r0);
  const large = (a1 - a0 + 360) % 360 > 180 ? 1 : 0;
  return `M ${p0.x} ${p0.y} A ${r1} ${r1} 0 ${large} 1 ${p1.x} ${p1.y} L ${p2.x} ${p2.y} A ${r0} ${r0} 0 ${large} 0 ${p3.x} ${p3.y} Z`;
}

/**
 * 금리시계: 레벨 스코어(가로: 낮음↔높음)와 6개월 방향(세로: 하락↔상승)을 하나의 각도로 합쳐
 * 시계판 위에 놓는다 (12시=상승, 3시=높음, 6시=하락, 9시=낮음, 시계 방향 순환).
 * 이렇게 놓으면 코스톨라니 달걀의 A(금리 고점)~F가 시계판 둘레에 그대로 자리 잡는다.
 *
 * - 바깥 색 띠: A~F 구간 안내 (참고용, 현재 구간만 진하게)
 * - 안쪽 나선: 현재 사이클 시작부터 지금까지의 궤적. 안쪽이 과거, 바깥 테두리가 현재라서
 *   한 바퀴 넘게 돌아도 겹치지 않고 "어디서 와서 지금 어디인지"가 읽힌다.
 */
export function RateClockFace({ trajectory, current }: Props) {
  const currentAngle = clockAngle(current.levelScore, current.delta6m);
  const currentZone = zoneForAngle(currentAngle);

  // 궤적 + 현재 위치(마지막)를 나선 좌표로
  const samples = [
    ...(trajectory ?? []).map((p) => ({ date: p.date, angle: clockAngle(p.levelScore, p.delta6m) })),
    { date: "지금", angle: currentAngle },
  ];
  const n = samples.length;
  const radiusAt = (i: number) => SPIRAL_START + (R - SPIRAL_START) * (n > 1 ? i / (n - 1) : 1);

  // 이웃한 두 점 사이를 각도·반지름으로 보간해 매끄러운 나선 조각을 만든다.
  const pieces = samples.slice(0, -1).map((s, i) => {
    const e = samples[i + 1];
    let d = e.angle - s.angle;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    const steps = Math.max(2, Math.ceil(Math.abs(d) / 4));
    const r0 = radiusAt(i);
    const r1 = radiusAt(i + 1);
    let path = "";
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const p = pt(s.angle + d * t, r0 + (r1 - r0) * t);
      path += `${k === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)} `;
    }
    return { path, color: zoneForAngle(s.angle).color, opacity: 0.25 + 0.75 * ((i + 1) / Math.max(1, n - 1)) };
  });

  // 진행 방향 화살표 (일정 간격마다 접선 방향으로)
  const arrows = samples
    .map((s, i) => ({ s, i }))
    .filter(({ i }) => i > 0 && i < n - 2 && i % 9 === 0)
    .map(({ s, i }) => {
      const e = samples[i + 1];
      const a = pt(s.angle, radiusAt(i));
      let d = e.angle - s.angle;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      const b = pt(s.angle + (d === 0 ? 0.01 : d), radiusAt(i + 1));
      const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      return { x: a.x, y: a.y, deg, color: zoneForAngle(s.angle).color };
    });

  // 연도 표시 (매년 1월). 같은 자리에 머문 해는 라벨이 겹치므로 가까운 것은 건너뛴다.
  const years: { x: number; y: number; year: string }[] = [];
  samples.forEach((s, i) => {
    if (!s.date.endsWith("-01")) return;
    const p = pt(s.angle, radiusAt(i));
    if (years.some((y) => Math.hypot(y.x - p.x, y.y - p.y) < 26)) return;
    if (Math.hypot(p.x - CX, p.y - CY) < SPIRAL_START + 4 && Math.abs(p.y - CY) < 24) return;
    years.push({ ...p, year: s.date.slice(0, 4) });
  });

  const start = samples.length > 1 ? { ...pt(samples[0].angle, radiusAt(0)), date: samples[0].date } : null;
  const now = pt(currentAngle, R);
  const ticks = Array.from({ length: 60 }, (_, i) => i * 6);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`금리시계: 현재 정책금리 ${current.policyRate.toFixed(2)}%, 레벨 스코어 ${current.levelScore}점. 코스톨라니 달걀이론의 ${currentZone.from}→${currentZone.to} 구간(${currentZone.name})에 가까운 위치이며, 안쪽 나선은 ${start?.date ?? ""}부터 지금까지의 궤적`}
      style={{ width: "100%", maxWidth: 500, margin: "0 auto", display: "block", overflow: "visible" }}
    >
      <defs>
        <radialGradient id="faceFill" cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor="var(--surface-solid)" stopOpacity={0.7} />
          <stop offset="100%" stopColor="var(--surface-solid)" stopOpacity={0.25} />
        </radialGradient>
        <linearGradient id="halfTint" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--heat)" stopOpacity={0.14} />
          <stop offset="48%" stopColor="var(--heat)" stopOpacity={0.02} />
          <stop offset="52%" stopColor="var(--accent)" stopOpacity={0.02} />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.16} />
        </linearGradient>
        <filter id="markerGlow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id="bandGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      {/* 시계판: 위쪽(상승기·호황기)은 따뜻하게, 아래쪽(하락기·불황기)은 차갑게 */}
      <circle cx={CX} cy={CY} r={R + 2} fill="url(#faceFill)" />
      <circle cx={CX} cy={CY} r={R + 2} fill="url(#halfTint)" stroke="var(--line)" />
      <line x1={CX - R} y1={CY} x2={CX + R} y2={CY} stroke="var(--line)" strokeDasharray="3 5" />

      {/* A~F 구간 색 띠 */}
      {CYCLE_ZONES.map((z) => {
        const on = z.key === currentZone.key;
        const d = arcBand(z.start + 1, z.start + 59, BAND_IN, BAND_OUT);
        return (
          <g key={z.key}>
            {on && <path d={d} fill={z.color} opacity={0.6} filter="url(#bandGlow)" />}
            <path d={d} fill={z.color} opacity={on ? 0.95 : 0.28} />
          </g>
        );
      })}

      {/* 지점 A~F */}
      {CYCLE_POINTS.map((p) => {
        const dot = pt(p.angle, (BAND_IN + BAND_OUT) / 2);
        const lab = pt(p.angle, BAND_OUT + 18);
        const right = p.angle === 90;
        const left = p.angle === 270;
        return (
          <g key={p.letter}>
            <circle cx={dot.x} cy={dot.y} r={4.5} fill="var(--surface-solid)" stroke="var(--fg)" strokeWidth={1.5} />
            <text
              x={lab.x + (right ? -8 : left ? 8 : 0)}
              y={lab.y + 5}
              fontSize={14}
              fontWeight={700}
              textAnchor={right ? "start" : left ? "end" : "middle"}
              fill="var(--fg)"
            >
              {left && <tspan fontSize={11} fontWeight={500} fill="var(--muted)">{p.label} </tspan>}
              {p.letter}
              {right && <tspan fontSize={11} fontWeight={500} fill="var(--muted)"> {p.label}</tspan>}
            </text>
          </g>
        );
      })}

      {/* 시계 눈금 */}
      {ticks.map((a, i) => {
        const major = i % 5 === 0;
        const o = pt(a, R - 2);
        const inn = pt(a, R - (major ? 11 : 6));
        return <line key={i} x1={inn.x} y1={inn.y} x2={o.x} y2={o.y} stroke={major ? "var(--line-strong)" : "var(--line)"} strokeWidth={major ? 1.6 : 1} strokeLinecap="round" />;
      })}

      {/* 축 안내 */}
      <text x={CX} y={CY - BAND_OUT - 22} fontSize={11.5} textAnchor="middle" fill="var(--heat)" fontWeight={600}>
        ↑ 금리 상승기 · 호황기
      </text>
      <text x={CX} y={CY + BAND_OUT + 32} fontSize={11.5} textAnchor="middle" fill="var(--accent)" fontWeight={600}>
        ↓ 금리 하락기 · 불황기
      </text>

      {/* 지나온 궤적 (나선: 안쪽=과거 → 바깥=현재) */}
      {pieces.map((p, i) => (
        <path key={i} d={p.path} fill="none" stroke={p.color} strokeWidth={3} strokeLinecap="round" opacity={p.opacity} />
      ))}
      {arrows.map((a, i) => (
        <path key={i} d="M -4 -4 L 3 0 L -4 4" transform={`translate(${a.x} ${a.y}) rotate(${a.deg})`} fill="none" stroke={a.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {years.map((y) => (
        <g key={y.year}>
          <circle cx={y.x} cy={y.y} r={2.5} fill="var(--fg)" />
          <text x={y.x} y={y.y - 6} fontSize={9.5} textAnchor="middle" fill="var(--muted)" style={{ fontFamily: "var(--font-num)" }}>
            {y.year}
          </text>
        </g>
      ))}
      {start && (
        <g>
          <circle cx={start.x} cy={start.y} r={4.5} fill="var(--surface-solid)" stroke="var(--muted)" strokeWidth={1.5} />
          <text x={start.x} y={start.y + 16} fontSize={9.5} textAnchor="middle" fill="var(--muted)">
            시작 {start.date.replace("-", ".")}
          </text>
        </g>
      )}

      {/* 현재 위치 */}
      <circle cx={now.x} cy={now.y} r={17} fill={currentZone.color} opacity={0.6} filter="url(#markerGlow)" />
      <circle cx={now.x} cy={now.y} r={8.5} fill={currentZone.color} stroke="#fff" strokeWidth={2.5} />
      <g transform={`translate(${now.x} ${now.y - 26})`}>
        <rect x={-19} y={-11} width={38} height={20} rx={10} fill="var(--surface-solid)" stroke={currentZone.color} />
        <text y={3.5} fontSize={11} fontWeight={700} textAnchor="middle" fill="var(--fg)">
          지금
        </text>
      </g>

      {/* 중앙: 실제 정책금리 */}
      <text x={CX} y={CY + 2} fontSize={27} fontWeight={600} textAnchor="middle" fill="var(--fg)" style={{ fontFamily: "var(--font-num)", letterSpacing: "-0.03em" }}>
        {current.policyRate.toFixed(2)}%
      </text>
      <text x={CX} y={CY + 20} fontSize={10.5} textAnchor="middle" fill="var(--muted)">
        현재 정책금리
      </text>
    </svg>
  );
}
