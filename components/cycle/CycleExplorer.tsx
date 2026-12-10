"use client";

import { useEffect, useState } from "react";
import type { CachedRateClockResult } from "@/lib/rate-clock/model";
import { zoneForAngle } from "@/lib/rate-clock/cycleZones";
import { useAssetStats, useRateClockCycles } from "@/lib/client/useRateClock";
import type { AssetStats } from "@/lib/rate-clock/assetStats";
import { CycleDial } from "./CycleDial";
import { CycleGuide } from "@/components/CycleGuide";
import { buildViewRecords, type ViewRecord } from "@/lib/client/cycleRecords";

const ym = (d: string) => d.replace("-", ".");
const yy = (d: string) => `'${d.slice(2, 4)}`;

/** 홈 화면(미국) 사이클 영역 */
export function CycleExplorer({ data }: { data: CachedRateClockResult }) {
  const { data: hist } = useRateClockCycles();
  const { data: assetStats } = useAssetStats();
  return (
    <CycleBrowser
      records={buildViewRecords(data, hist?.cycles ?? [])}
      assetStats={assetStats ?? undefined}
      timelineNote="사이클은 NBER 경기침체가 끝난 달부터 다음 침체가 끝난 달까지예요. 막대 끝의 어두운 부분이 침체 기간이에요."
      pastNote="지난 사이클의 높이는 그 사이클 안의 최고·최저 금리를 기준으로 봤어요 (금리 수준이 시대마다 달라서). 현재 사이클은 최근 3개 사이클 기준 레벨 스코어예요."
      rateCaption="정책금리"
    />
  );
}

interface BrowserProps {
  records: ViewRecord[];
  assetStats?: AssetStats;
  timelineNote: string;
  pastNote: string;
  /** 시계판 가운데 숫자 설명 (예: 정책금리, 기준금리) */
  rateCaption: string;
}

/** 사이클 타임라인 + 시계판 + 되감기 슬라이더 + 안내 패널 (미국·한국 공용) */
export function CycleBrowser({ records, assetStats, timelineNote, pastNote, rateCaption }: BrowserProps) {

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
        {timelineNote}
      </p>
      <CycleViewer key={selected.id} record={selected} assetStats={assetStats} pastNote={pastNote} rateCaption={rateCaption} />
    </div>
  );
}

function CycleViewer({
  record,
  assetStats,
  pastNote,
  rateCaption,
}: {
  record: ViewRecord;
  assetStats?: AssetStats;
  pastNote: string;
  rateCaption: string;
}) {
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
          valueCaption={isNow ? `현재 ${rateCaption}` : `그 달 ${rateCaption}`}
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
          <p className="muted small">{pastNote}</p>
        )}
      </div>
      <CycleGuide path={shown} signals={signals} live={isNow} assetStats={assetStats} />
    </div>
  );
}
