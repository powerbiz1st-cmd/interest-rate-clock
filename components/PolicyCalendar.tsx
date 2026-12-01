"use client";

import { useSyncExternalStore } from "react";
import { MEETINGS, daysUntil, formatMeeting, nextMeeting, todayKst, type Bank } from "@/lib/rate-clock/meetings";
import { Icon } from "./icons";

const noop = () => () => {};
/** 오늘 날짜(한국 시간). 서버 렌더링 때는 null → 날짜 의존 문구는 브라우저에서만 그린다. */
export function useToday(): string | null {
  return useSyncExternalStore(noop, () => todayKst(), () => null);
}

export interface Decision {
  date: string; // YYYY-MM-DD
  delta: number; // %p
  rate?: number;
}

const BANK_NAME: Record<Bank, string> = { fomc: "FOMC", bok: "금융통화위원회" };
const dot = (d: string) => d.replaceAll("-", ".");
const signed = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%p`;

/** 다음 금리 결정 회의(D-day)와 최근 결정들 */
export function PolicyCalendar({ bank, decisions, className = "" }: { bank: Bank; decisions: Decision[]; className?: string }) {
  const today = useToday();
  const next = today ? nextMeeting(bank, today) : null;
  const days = today && next ? daysUntil(today, next.end) : null;
  const recent = [...decisions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const last = recent[0];

  return (
    <section className={`panel cal ${className}`}>
      <div className="panel-h">
        <h2>
          <Icon name="calendar" /> {BANK_NAME[bank]} 일정
        </h2>
        <a className="muted small" href={MEETINGS[bank].source} target="_blank" rel="noreferrer">
          공식 일정 ↗
        </a>
      </div>

      <div className="cal-next">
        <span className="muted small">다음 금리 결정</span>
        {today === null ? (
          <b className="num">&nbsp;</b>
        ) : next ? (
          <div className="cal-row">
            <b>{formatMeeting(next)}</b>
            <span className={`pill ${days !== null && days <= 7 ? "warn" : "acc"}`}>{days === 0 ? "오늘 발표" : `D-${days}`}</span>
            {next.sep && <span className="pill">경제전망 발표</span>}
            {next.tentative && <span className="pill">잠정</span>}
          </div>
        ) : (
          <b className="muted">다음 일정 발표 전</b>
        )}
      </div>

      {last && (
        <div className="cal-last">
          <span className="muted small">최근 결정</span>
          <div className="cal-row">
            <b className="num">{dot(last.date)}</b>
            <span className={`pill ${last.delta > 0 ? "heat" : "ok"}`}>
              {last.delta > 0 ? "인상" : "인하"} {signed(last.delta)}
            </span>
            {last.rate !== undefined && <span className="num muted">→ {last.rate.toFixed(2)}%</span>}
          </div>
        </div>
      )}

      {recent.length > 1 && (
        <ol className="cal-list">
          {recent.slice(1).map((d) => (
            <li key={d.date}>
              <span className="num muted">{dot(d.date)}</span>
              <span className={d.delta > 0 ? "up" : "down"}>
                {d.delta > 0 ? "▲" : "▼"} {signed(d.delta)}
              </span>
              {d.rate !== undefined && <span className="num muted">{d.rate.toFixed(2)}%</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
