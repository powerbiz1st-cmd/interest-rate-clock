"use client";

import { useEffect, useState } from "react";
import type { CachedRateClockResult } from "@/lib/rate-clock/model";
import type { CycleRecord } from "@/lib/rate-clock/cycleHistory";
import type { CyclePathPoint, CycleSignal } from "@/lib/rate-clock/cyclePath";
import { cyclePathFromResult } from "@/lib/rate-clock/cyclePath";
import { zoneForAngle } from "@/lib/rate-clock/cycleZones";
import { useRateClockCycles } from "@/lib/client/useRateClock";
import { CycleDial } from "./CycleDial";
import { CycleGuide } from "@/components/CycleGuide";

type ViewPoint = CyclePathPoint & { rate?: number; levelScore?: number };

interface ViewRecord {
  id: string;
  start: string;
  end: string | null;
  months: number;
  laps: number;
  peakRate?: number;
  lowRate?: number;
  points: ViewPoint[];
  signals: CycleSignal[];
  /** 사이클 끝 무렵 침체 기간 (타임라인 음영) */
  recessionMonths: number;
}

const ym = (d: string) => d.replace("-", ".");
const yy = (d: string) => `'${d.slice(2, 4)}`;

function sweepLaps(points: { angle: number }[]) {
  let s = 0;
  for (let i = 1; i < points.length; i++) s += (points[i].angle - points[i - 1].angle + 360) % 360;
  return Math.round((s / 360) * 100) / 100;
}

function monthsBetween(a: string, b: string) {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return (by - ay) * 12 + (bm - am) + 1;
}

/** 홈 화면 사이클 영역: 사이클 타임라인 + 시계판 + 되감기 슬라이더 + 안내 패널 */
export function CycleExplorer({ data }: { data: CachedRateClockResult }) {
  const { data: hist } = useRateClockCycles();

  const records: ViewRecord[] = (() => {
    const recessions = data.cycleContext.completedCycles;
    const past: ViewRecord[] = (hist?.cycles ?? []).map((c: CycleRecord) => {
      const rec = recessions.find((r) => r.trough === c.end);
      return { ...c, recessionMonths: rec ? monthsBetween(rec.peak, rec.trough) : 0 };
    });

    const path = cyclePathFromResult(data.trajectory, {
      asOf: data.asOf,
      levelScore: data.levelScore,
      delta6m: data.direction.delta6m,
      ...data.policyMove,
    });
    const traj = data.trajectory;
    const current: ViewRecord = {
      id: "current",
      start: traj[0]?.date ?? data.asOf.slice(0, 7),
      end: null,
      months: path.points.length,
      laps: sweepLaps(path.points),
      peakRate: Math.max(...traj.map((t) => t.rate ?? 0), data.policyRate.current),
      lowRate: Math.min(...traj.map((t) => t.rate ?? Infinity), data.policyRate.current),
      points: path.points.map((p, i) => ({
        ...p,
        rate: i < traj.length ? traj[i].rate : data.policyRate.current,
        levelScore: i < traj.length ? traj[i].levelScore : data.levelScore,
      })),
      signals: path.signals,
      recessionMonths: 0,
    };
    return [...past, current];
  })();

  const [selectedId, setSelectedId] = useState("current");
  const selected = records.find((r) => r.id === selectedId) ?? records[records.length - 1];

  return (
    <div className="explorer">
      <div className="cyc-timeline" role="tablist" aria-label="경기 사이클 선택">
        {records.map((r) => {
          const on = r.id === selected.id;
          const endLabel = r.end ? yy(r.end) : "현재";
          return (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={on}
              className={`cyc-item${on ? " on" : ""}${r.end ? "" : " live"}`}
              style={{ flexGrow: r.months, ["--rec" as string]: `${(r.recessionMonths / r.months) * 100}%` }}
              onClick={() => setSelectedId(r.id)}
              title={`${ym(r.start)} – ${r.end ? ym(r.end) : "지금"} · ${r.laps.toFixed(1)}바퀴`}
            >
              <span className="cyc-bar" />
              <span className="cyc-lb">
                {yy(r.start)}–{endLabel}
              </span>
            </button>
          );
        })}
      </div>
      <p className="muted small" style={{ marginTop: -6 }}>
        사이클은 NBER 경기침체가 끝난 달부터 다음 침체가 끝난 달까지예요. 막대 끝의 어두운 부분이 침체 기간이에요.
      </p>
      <CycleViewer key={selected.id} record={selected} />
    </div>
  );
}

function CycleViewer({ record }: { record: ViewRecord }) {
  const last = record.points.length - 1;
  const [cursor, setCursor] = useState(last);
  const [playing, setPlaying] = useState(false);
  const live = record.end === null;

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setCursor((c) => {
        if (c >= last) {
          setPlaying(false);
          return c;
        }
        return c + 1;
      });
    }, 130);
    return () => clearInterval(t);
  }, [playing, last]);

  const shown = record.points.slice(0, cursor + 1);
  const at = record.points[cursor];
  const atEnd = cursor === last;
  const isNow = live && atEnd;
  const zone = zoneForAngle(at?.angle ?? 270);
  const signals = record.signals.filter((s) => s.date <= (at?.date ?? ""));
  const value = at?.rate !== undefined ? `${at.rate.toFixed(2)}%` : `${at?.levelScore ?? "-"}`;

  const togglePlay = () => {
    if (!playing && cursor >= last) setCursor(0);
    setPlaying((p) => !p);
  };

  return (
    <div className="cycle">
      <div className="dial-col">
        <CycleDial
          points={shown}
          signals={signals}
          value={value}
          valueCaption={isNow ? "현재 정책금리" : "그 달 정책금리"}
          cursorLabel={isNow ? `지금 ${ym(at.date)}` : ym(at?.date ?? "")}
          laps={atEnd ? record.laps : undefined}
        />
        <div className="scrub">
          <button type="button" className="play" onClick={togglePlay} aria-label={playing ? "재생 멈춤" : "사이클 재생"}>
            {playing ? "❚❚" : "▶"}
          </button>
          <input
            type="range"
            min={0}
            max={last}
            value={cursor}
            onChange={(e) => {
              setPlaying(false);
              setCursor(Number(e.target.value));
            }}
            aria-label="사이클 안에서 볼 달"
            style={{ ["--p" as string]: `${(cursor / Math.max(last, 1)) * 100}%` }}
          />
          <span className="num small" style={{ minWidth: 64, textAlign: "right" }}>
            {ym(at?.date ?? "")}
          </span>
        </div>
        <div className="cyc-stats">
          <div>
            <span className="muted small">기간</span>
            <b className="num">
              {ym(record.start)} – {record.end ? ym(record.end) : "지금"}
            </b>
          </div>
          <div>
            <span className="muted small">금리 범위</span>
            <b className="num">
              {record.lowRate?.toFixed(2)}–{record.peakRate?.toFixed(2)}%
            </b>
          </div>
          <div>
            <span className="muted small">순환</span>
            <b className="num">{record.laps.toFixed(1)}바퀴</b>
          </div>
          <div>
            <span className="muted small">이 달 구간</span>
            <b style={{ color: zone.color }}>
              {zone.from}→{zone.to} {zone.short}
            </b>
          </div>
        </div>
        {!live && (
          <p className="muted small">
            지난 사이클의 높이는 그 사이클 안의 최고·최저 금리를 기준으로 봤어요 (금리 수준이 시대마다 달라서). 현재 사이클은 최근 3개 사이클 기준 레벨 스코어예요.
          </p>
        )}
      </div>
      <CycleGuide path={shown} signals={signals} live={isNow} />
    </div>
  );
}
