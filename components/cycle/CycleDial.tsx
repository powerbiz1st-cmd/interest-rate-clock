import { useEffect, useRef, useState } from "react";
import { CYCLE_POINTS, CYCLE_ZONES, zoneForAngle } from "@/lib/rate-clock/cycleZones";
import type { CycleSignal } from "@/lib/rate-clock/cyclePath";
import { arc, band, lapInfo, polar, wedge } from "./geo";

const S = 480;
const C = S / 2;
const R0 = 116; // 진행 링 안쪽
const R1 = 166; // 진행 링 바깥
const DISC = 188; // 어두운 계기판 원판
const RO = 212; // 바깥 안내 링 (화살표·반원 이름)
const HUB = 40;

// 계기판 색은 globals.css의 --dial-* 변수 (다크: 어두운 레이더 판 / 라이트: 밝은 유리 판)
const INK = "var(--dial-ink)";
const INK_MUTED = "var(--dial-ink-muted)";
const PLATE = "var(--dial-plate-1)";

const INTRO_DELAY = 650; // 화면이 자리 잡은 뒤 "이제 돈다"를 알아챌 수 있게 잠깐 멈췄다가 시작
const INTRO_MIN = 2200; // 처음 감기는 애니메이션 길이 (돈 각도에 따라 2.2~3.4초)
const INTRO_MAX = 3400;

/**
 * 누적 회전각이 바뀌면 바로 뛰지 않고 부드럽게 따라가게 한다 (재생 중에는 다음 값을 계속 쫓아감).
 * 처음 그려질 때(페이지 진입·사이클 선택)는 잠깐 쉬었다가 사이클 시작점에서 지금까지 천천히 감겨 들어온다.
 * settled는 처음 애니메이션이 끝났는지 — "지금" 라벨은 도착한 뒤에 나타난다.
 */
function useTween(target: number, duration = 380) {
  const [value, setValue] = useState(0);
  const [settled, setSettled] = useState(false);
  const valueRef = useRef(0);
  const introRef = useRef(true);

  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const from = valueRef.current;
    const intro = introRef.current && from === 0;
    let raf = 0;
    let timer = 0;

    if (reduce || Math.abs(target - from) < 0.01) {
      raf = requestAnimationFrame(() => {
        valueRef.current = target;
        introRef.current = false;
        setValue(target);
        setSettled(true);
      });
      return () => cancelAnimationFrame(raf);
    }

    const dur = intro ? Math.min(INTRO_MAX, INTRO_MIN + Math.abs(target - from) * 2) : duration;
    const run = () => {
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / dur);
        // 처음: 천천히 출발해 천천히 도착(easeInOutCubic) / 그 뒤: 바로 따라붙음(easeOutCubic)
        const eased = intro ? (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2) : 1 - (1 - k) ** 3;
        const v = from + (target - from) * eased;
        valueRef.current = v;
        setValue(v);
        if (k < 1) raf = requestAnimationFrame(tick);
        else if (intro) {
          introRef.current = false;
          setSettled(true);
        }
      };
      raf = requestAnimationFrame(tick);
    };
    if (intro) timer = window.setTimeout(run, INTRO_DELAY);
    else run();
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [target, duration]);

  return { value, settled };
}

export interface DialPoint {
  date: string; // YYYY-MM
  angle: number;
}

interface Props {
  /** 사이클 시작부터 커서(보고 있는 달)까지의 위치 */
  points: DialPoint[];
  signals: CycleSignal[];
  /** 가운데 큰 숫자 (예: 3.88%) */
  value: string;
  valueCaption: string;
  /** 커서 라벨 (예: "지금 2026.11", "2008.09") */
  cursorLabel: string;
  laps?: number;
}

/**
 * 사이클 시계판 (시안 A 디자인 + 시안 B 표현 형식).
 * - 어두운 레이더 원판, 구간 경계선, 옅은 동심원 (A)
 * - 6구간 링이 사이클 시작부터 지나온 만큼 구간 색으로 차오름, 지금 지점을 가로지르는 밝은 선 (B)
 * - 가운데 나침반 화살표가 지금 방향을 가리키고, 레이더 빔이 그 방향의 링을 비춘다 (A+B)
 * - 바깥 링의 순환 화살표와 인상기/인하기 이름 (B)
 */
export function CycleDial({ points, signals, value, valueCaption, cursorLabel, laps }: Props) {
  const target = lapInfo(points);
  // 링 채움·화살표·빔·지금 선은 누적 회전각을 부드럽게 보간한 값으로 그린다.
  // 지금 각도 = 첫 달 각도 + 누적 회전, 링은 지금에서 거꾸로 최대 한 바퀴만 채운다.
  const { value: total, settled } = useTween(target.total);
  const sweep = Math.min(total, 360);
  const now = (((target.origin + total) % 360) + 360) % 360;
  const lap = { ...target, sweep, now, start: (now - sweep + 360) % 360 };
  const zone = zoneForAngle(lap.now);
  const lineIn = polar(C, C, lap.now, R0 - 4);
  const lineOut = polar(C, C, lap.now, R1 + 10);
  const labelAt = polar(C, C, lap.now, DISC + 8);
  const lastDate = points[points.length - 1]?.date ?? "";

  // 지나온 구간을 3° 조각으로, 지금에 가까울수록 진하게
  const slices: { a: number; s: number; o: number; color: string }[] = [];
  for (let d = 0; d < lap.sweep; d += 3) {
    const a = lap.start + d;
    const s = Math.min(3.2, lap.sweep - d);
    slices.push({ a, s, o: 0.22 + 0.78 * ((d + s) / Math.max(lap.sweep, 1)) ** 1.5, color: zoneForAngle(a + s / 2).color });
  }

  // 가운데 숫자는 빔 반대편에 둬서 겹치지 않게
  const textAt = polar(C, C, lap.now + 180, 64);
  const sigMarks = signals
    .filter((s) => s.date <= lastDate)
    .map((s) => {
      const p = points.find((q) => q.date >= s.date);
      return p ? { ...polar(C, C, p.angle, R0 - 12), s } : null;
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);

  const topPath = (() => {
    const p0 = polar(C, C, 296, RO + 10);
    const p1 = polar(C, C, 64, RO + 10);
    return `M ${p0.x} ${p0.y} A ${RO + 10} ${RO + 10} 0 0 1 ${p1.x} ${p1.y}`;
  })();
  const bottomPath = (() => {
    const p0 = polar(C, C, 244, RO + 20);
    const p1 = polar(C, C, 116, RO + 20);
    return `M ${p0.x} ${p0.y} A ${RO + 20} ${RO + 20} 0 0 0 ${p1.x} ${p1.y}`;
  })();

  return (
    <svg
      viewBox={`0 0 ${S} ${S}`}
      role="img"
      aria-label={`사이클 시계판: ${cursorLabel} ${zone.from}→${zone.to} ${zone.name} 구간, ${valueCaption} ${value}`}
      className="dial-svg"
    >
      <defs>
        <path id="dlTop" d={topPath} />
        <path id="dlBottom" d={bottomPath} />
        <radialGradient id="dlPlate" cx="50%" cy="50%" r="50%">
          <stop offset="0%" style={{ stopColor: "var(--dial-plate-0)" }} />
          <stop offset="100%" style={{ stopColor: "var(--dial-plate-1)" }} />
        </radialGradient>
        <radialGradient id="dlBeam" cx="50%" cy="50%" r="50%">
          <stop offset="0%" style={{ stopColor: "var(--dial-beam)", stopOpacity: "var(--dial-beam-a)" }} />
          <stop offset="70%" style={{ stopColor: "var(--dial-beam)", stopOpacity: 0.12 }} />
          <stop offset="100%" style={{ stopColor: "var(--dial-beam)", stopOpacity: 0 }} />
        </radialGradient>
        <filter id="dlGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      {/* 바깥 안내 링 + 순환 화살표 + 반원 이름 (테마 색) */}
      {[0, 90, 180, 270].map((a) => (
        <path key={a} d={arc(C, C, RO, a + 6, 78)} fill="none" stroke="var(--line-strong)" strokeWidth={1.2} />
      ))}
      {[0, 90, 180, 270].map((a) => {
        const p = polar(C, C, a, RO);
        return (
          <g key={a} transform={`translate(${p.x} ${p.y})`}>
            <circle r={12} fill="var(--surface-solid)" stroke="var(--line-strong)" />
            <path d="M -4 0 L 4 0 M 0.5 -3.5 L 4.5 0 L 0.5 3.5" transform={`rotate(${a})`} stroke="var(--fg)" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
      <text fontSize={12} letterSpacing="0.14em" fill="var(--heat)" fontWeight={600}>
        <textPath href="#dlTop" startOffset="50%" textAnchor="middle">
          금리 인상기 · 호황기
        </textPath>
      </text>
      <text fontSize={12} letterSpacing="0.14em" fill="var(--accent)" fontWeight={600}>
        <textPath href="#dlBottom" startOffset="50%" textAnchor="middle">
          금리 인하기 · 불황기
        </textPath>
      </text>

      {/* 어두운 레이더 원판 */}
      <circle cx={C} cy={C} r={DISC} fill="url(#dlPlate)" />
      <circle cx={C} cy={C} r={DISC} fill="none" stroke="var(--dial-rim)" strokeOpacity={0.5} strokeWidth={1.4} />
      {[70, 95].map((r) => (
        <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="var(--dial-grid)" />
      ))}

      {/* 진행 링: 바탕 + 지나온 만큼 차오름 */}
      {CYCLE_ZONES.map((z) => (
        <path key={z.key} d={band(C, C, R0, R1, z.start, 60)} fill="var(--dial-base)" />
      ))}
      {slices.map((s, i) => (
        <path key={i} d={band(C, C, R0, R1, s.a, s.s)} fill={s.color} fillOpacity={s.o} />
      ))}

      {/* 지금 구간 바깥 빛 호 (A) */}
      <path d={arc(C, C, R1 + 7, zone.start + 1.5, 57)} fill="none" stroke={zone.color} strokeWidth={9} opacity={0.55} filter="url(#dlGlow)" />
      <path d={arc(C, C, R1 + 7, zone.start + 1.5, 57)} fill="none" stroke={zone.color} strokeWidth={4} strokeLinecap="round" />

      {/* 레이더 빔: 가운데에서 지금 방향의 링까지 */}
      <path d={wedge(C, C, R1 + 4, lap.now - 13, 26)} fill="url(#dlBeam)" />

      {/* 구간 경계선 + 문자 */}
      {CYCLE_POINTS.map((p) => {
        const a = polar(C, C, p.angle, HUB + 4);
        const b = polar(C, C, p.angle, R1 + 1);
        const l = polar(C, C, p.angle, R1 + 13);
        return (
          <g key={p.letter}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={PLATE} strokeWidth={3.5} />
            <line x1={a.x} y1={a.y} x2={polar(C, C, p.angle, R0).x} y2={polar(C, C, p.angle, R0).y} stroke="var(--dial-grid)" />
            <text x={l.x} y={l.y + 4.5} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>
              {p.letter}
            </text>
          </g>
        );
      })}

      {/* 구간 이름 */}
      {CYCLE_ZONES.map((z) => {
        const p = polar(C, C, z.start + 30, (R0 + R1) / 2);
        const on = z.key === zone.key;
        return (
          <text key={z.key} x={p.x} y={p.y + 4.5} textAnchor="middle" fontSize={on ? 14 : 12} fontWeight={on ? 700 : 500} fill={on ? "var(--dial-on)" : INK_MUTED} stroke="var(--dial-halo)" strokeWidth={on ? 3 : 2} style={{ paintOrder: "stroke" }}>
            {z.short}
          </text>
        );
      })}

      {/* 시작점 */}
      {points.length > 1 &&
        (() => {
          const p = polar(C, C, lap.start, (R0 + R1) / 2);
          return <circle cx={p.x} cy={p.y} r={4} fill={PLATE} stroke={INK} strokeWidth={1.6} />;
        })()}

      {/* 역행 신호 */}
      {sigMarks.map((m) => (
        <g key={m.s.date} transform={`translate(${m.x} ${m.y})`}>
          <title>{`${m.s.date.replace("-", ".")} ${m.s.text}`}</title>
          <circle r={7} fill={PLATE} stroke="#f5a524" strokeWidth={1.6} />
          <text y={3.6} fontSize={9.5} fontWeight={800} textAnchor="middle" fill="#f5a524">
            !
          </text>
        </g>
      ))}

      {/* 지금 지점: 링을 가로지르는 밝은 선 (B) */}
      <line x1={lineIn.x} y1={lineIn.y} x2={lineOut.x} y2={lineOut.y} stroke="var(--dial-line-glow)" strokeWidth={7} opacity={0.55} filter="url(#dlGlow)" />
      <line x1={lineIn.x} y1={lineIn.y} x2={lineOut.x} y2={lineOut.y} stroke="var(--dial-line)" strokeWidth={2.2} />

      {/* 가운데 나침반 */}
      <circle cx={C} cy={C} r={HUB} fill="var(--dial-hub)" stroke="var(--dial-rim)" strokeOpacity={0.6} />
      <circle cx={C} cy={C} r={HUB - 8} fill="none" stroke="var(--dial-rim)" strokeOpacity={0.3} strokeDasharray="2 3" />
      <g transform={`translate(${C} ${C}) rotate(${lap.now})`}>
        <path d="M 0 -27 L 14 12 L 0 4 L -14 12 Z" fill="var(--dial-arrow)" />
      </g>

      {/* 값 (빔 반대편) */}
      <text x={textAt.x} y={textAt.y - 2} textAnchor="middle" fontSize={24} fontWeight={600} fill={INK} style={{ fontFamily: "var(--font-num)", letterSpacing: "-0.03em" }}>
        {value}
      </text>
      <text x={textAt.x} y={textAt.y + 15} textAnchor="middle" fontSize={10.5} fill={INK_MUTED}>
        {valueCaption}
      </text>

      {/* 커서 라벨 (원판 바깥, 테마 색) */}
      <text
        x={labelAt.x + (lap.now > 0 && lap.now < 180 ? 4 : -4)}
        y={labelAt.y + (lap.now > 90 && lap.now < 270 ? 14 : -4)}
        textAnchor={lap.now > 0 && lap.now < 180 ? "start" : "end"}
        fontSize={12.5}
        fontWeight={700}
        fill="var(--fg)"
        style={{ opacity: settled ? 1 : 0, transition: "opacity 0.6s ease" }}
      >
        {cursorLabel}
      </text>
      {laps !== undefined && laps >= 1.05 && (
        <text x={10} y={20} fontSize={12} fill="var(--muted)">
          이 사이클 <tspan fill="var(--fg)" fontWeight={700}>{laps.toFixed(1)}바퀴</tspan>
        </text>
      )}
    </svg>
  );
}
