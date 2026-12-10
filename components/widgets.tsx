import { useId } from "react";

/** 원형 진행 링 (auto-writer 대시보드의 완료율 링과 같은 스타일) */
export function Ring({ value, size = 112, stroke = 10, children }: { value: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const id = useId();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ overflow: "visible" }}>
        <defs>
          <linearGradient id={`rg${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-2)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#rg${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(c * v) / 100} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ filter: "drop-shadow(0 0 6px color-mix(in srgb, var(--accent) 55%, transparent))" }}
        />
      </svg>
      <div className="c">{children}</div>
    </div>
  );
}

/** 카드 하단에 깔리는 빛나는 물결 라인 (값 배열을 부드러운 곡선으로) */
export function GlowWave({ values, className }: { values: number[]; className?: string }) {
  const id = useId();
  if (values.length < 2) return null;
  const W = 600;
  const H = 96;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 14 - ((v - min) / span) * (H - 34)] as const);
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  const area = `${d} L ${W} ${H} L 0 ${H} Z`;
  const last = pts[pts.length - 1];
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`wa${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`wl${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.1} />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity={1} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#wa${id})`} />
      <path d={d} fill="none" stroke={`url(#wl${id})`} strokeWidth={2.5} vectorEffect="non-scaling-stroke" style={{ filter: "drop-shadow(0 0 6px var(--accent))" }} />
      <circle cx={last[0]} cy={last[1]} r={4} fill="var(--accent)" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
