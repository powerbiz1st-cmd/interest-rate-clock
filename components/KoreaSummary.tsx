"use client";

import Link from "next/link";
import type { CachedRateClockResult } from "@/lib/rate-clock/model";
import { cyclePathFromResult } from "@/lib/rate-clock/cyclePath";
import { zoneForAngle, type CycleZone } from "@/lib/rate-clock/cycleZones";
import { useKoreaClock } from "@/lib/client/useRateClock";
import type { KoreaSnapshot } from "@/lib/korea/koreaClock";
import { Icon } from "./icons";

export function usZone(us: CachedRateClockResult): { zone: CycleZone; side: "rising" | "falling" } {
  const path = cyclePathFromResult(us.trajectory, {
    asOf: us.asOf,
    levelScore: us.levelScore,
    delta6m: us.direction.delta6m,
    ...us.policyMove,
  });
  const p = path.points[path.points.length - 1];
  return { zone: zoneForAngle(p?.angle ?? 270), side: p?.side ?? "rising" };
}

export function krZone(kr: KoreaSnapshot): { zone: CycleZone; side: "rising" | "falling" } {
  const c = kr.cycles[kr.cycles.length - 1];
  const p = c.points[c.points.length - 1];
  return { zone: zoneForAngle(p.angle), side: p.side };
}

/** 한미 금리차: 한국 기준금리 − 미국 목표금리 상단 (%p) */
export const rateGap = (us: CachedRateClockResult, kr: KoreaSnapshot) => Math.round((kr.rate - us.policyRate.targetRangeUpper) * 100) / 100;

function ZoneChip({ who, zone, side }: { who: string; zone: CycleZone; side: "rising" | "falling" }) {
  return (
    <div className="zchip" style={{ ["--z" as string]: zone.color }}>
      <span className="muted small">{who}</span>
      <b>
        <span className="zone-letters">
          {zone.from}→{zone.to}
        </span>{" "}
        {zone.short}
      </b>
      <span className="muted small">{side === "falling" ? "금리 인하기" : "금리 인상기"}</span>
    </div>
  );
}

/** 홈 화면 하단: 한국 금리시계 요약 + 한미 비교 */
export function KoreaSummary({ us }: { us: CachedRateClockResult }) {
  const { data: kr } = useKoreaClock();
  if (!kr) return null;
  const u = usZone(us);
  const k = krZone(kr);
  const gap = rateGap(us, kr);

  return (
    <section className="panel span-12 kr-sum">
      <div className="panel-h">
        <h2>
          <Icon name="globe" /> 미국 금리 흐름이 한국으로
        </h2>
        <Link href="/korea" className="pill acc" style={{ textDecoration: "none" }}>
          한국 금리시계 보기 →
        </Link>
      </div>
      <div className="kr-sum-row">
        <ZoneChip who="미국 연준" zone={u.zone} side={u.side} />
        <span className="kr-arrow" aria-hidden="true">
          →
        </span>
        <ZoneChip who="한국은행" zone={k.zone} side={k.side} />
        <div className="kr-nums">
          <div>
            <span className="muted small">한국 기준금리</span>
            <b className="num">{kr.rate.toFixed(2)}%</b>
          </div>
          <div>
            <span className="muted small">한미 금리차</span>
            <b className="num" style={{ color: gap < 0 ? "var(--bad)" : "var(--ok)" }}>
              {gap > 0 ? "+" : ""}
              {gap.toFixed(2)}%p
            </b>
          </div>
        </div>
      </div>
      <p className="muted small">
        한미 금리차는 한국 기준금리에서 미국 목표금리 상단({us.policyRate.targetRangeUpper.toFixed(2)}%)을 뺀 값이에요. 마이너스면 미국 금리가 더 높아
        자본이 미국 쪽으로 빠져나갈 압력이 커져요.
      </p>
    </section>
  );
}
