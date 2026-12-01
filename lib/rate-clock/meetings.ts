import meetingsData from "@/data/meetings.json";

/** FOMC · 한국은행 금통위 회의 일정 (공식 페이지에서 확인한 값, data/meetings.json) */

export interface Meeting {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD (결정 발표일)
  sep?: boolean;
  tentative?: boolean;
}

export type Bank = "fomc" | "bok";

export const MEETINGS: Record<Bank, { source: string; retrieved: string; meetings: Meeting[] }> = meetingsData;

/** today(YYYY-MM-DD) 이후(오늘 포함) 첫 결정일 회의. 일정이 아직 게시되지 않았으면 null. */
export function nextMeeting(bank: Bank, today: string): Meeting | null {
  return MEETINGS[bank].meetings.find((m) => m.end >= today) ?? null;
}

/** 두 날짜(YYYY-MM-DD) 사이 일수 */
export function daysUntil(today: string, target: string): number {
  return Math.round((Date.parse(`${target}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

/** 브라우저 기준 오늘 (한국 시간) */
export function todayKst(now = new Date()): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}

export function formatMeeting(m: Meeting): string {
  const [, sm, sd] = m.start.split("-").map(Number);
  const [, em, ed] = m.end.split("-").map(Number);
  if (m.start === m.end) return `${sm}월 ${sd}일`;
  return sm === em ? `${sm}월 ${sd}–${ed}일` : `${sm}월 ${sd}일–${em}월 ${ed}일`;
}
