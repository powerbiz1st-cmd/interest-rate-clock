import type { PolicyMove } from "./policyMoves";
import type { CycleSignal } from "./cyclePath";
import { buildJourney } from "./cycleZones";

/**
 * 구독용 RSS 피드 (정적 배포에서는 feed.xml 파일로 만들어 둔다).
 * 연준·한국은행의 금리 결정, 금리시계 구간 변경, 역행 신호를 최신순으로 담는다.
 */

export interface FeedItem {
  date: string; // YYYY-MM-DD
  title: string;
  description: string;
  link: string;
}

const ym = (d: string) => d.slice(0, 7).replace("-", ".");
const pct = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%p`;

export function buildFeedItems(params: {
  siteUrl: string;
  usMoves: PolicyMove[];
  usTargetAt: (date: string) => number | null;
  krChanges: { date: string; rate: number }[];
  usPath: { date: string; angle: number }[];
  krPath: { date: string; angle: number }[];
  usSignals: CycleSignal[];
  krSignals: CycleSignal[];
  since: string; // YYYY-MM-DD
}): FeedItem[] {
  const { siteUrl } = params;
  const items: FeedItem[] = [];

  for (const m of params.usMoves.filter((x) => x.date >= params.since)) {
    const upper = params.usTargetAt(m.date);
    items.push({
      date: m.date,
      title: `[연준] 기준금리 ${m.kind === "hike" ? "인상" : "인하"} ${pct(m.delta)}`,
      description: `연준이 ${m.date}에 목표금리를 ${m.kind === "hike" ? "올렸어요" : "내렸어요"}${upper !== null ? ` (상단 ${upper.toFixed(2)}%)` : ""}.`,
      link: `${siteUrl}/`,
    });
  }
  const kr = params.krChanges;
  for (let i = 1; i < kr.length; i++) {
    if (kr[i].date < params.since) continue;
    const d = kr[i].rate - kr[i - 1].rate;
    items.push({
      date: kr[i].date,
      title: `[한국은행] 기준금리 ${d > 0 ? "인상" : "인하"} ${pct(d)} → ${kr[i].rate.toFixed(2)}%`,
      description: `한국은행 금융통화위원회가 ${kr[i].date}에 기준금리를 ${kr[i].rate.toFixed(2)}%로 ${d > 0 ? "올렸어요" : "내렸어요"}.`,
      link: `${siteUrl}/korea/`,
    });
  }

  const zoneItems = (path: { date: string; angle: number }[], who: string, link: string) =>
    buildJourney(path)
      .slice(1)
      .filter((s) => `${s.from}-01` >= params.since)
      .map((s) => ({
        date: `${s.from}-01`,
        title: `[${who} 금리시계] ${s.zone.from}→${s.zone.to} ${s.zone.name} 구간 진입`,
        description: `${ym(s.from)}부터 ${s.zone.name} 구간이에요. ${s.zone.desc}`,
        link,
      }));
  items.push(...zoneItems(params.usPath, "미국", `${siteUrl}/`), ...zoneItems(params.krPath, "한국", `${siteUrl}/korea/`));

  for (const [who, sigs, link] of [
    ["미국", params.usSignals, `${siteUrl}/`],
    ["한국", params.krSignals, `${siteUrl}/korea/`],
  ] as const) {
    for (const s of sigs) {
      if (`${s.date}-01` < params.since) continue;
      items.push({ date: `${s.date}-01`, title: `[${who} 금리시계] 역행 신호 ${ym(s.date)}`, description: s.text, link });
    }
  }

  return items.sort((a, b) => b.date.localeCompare(a.date));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function renderRss(items: FeedItem[], siteUrl: string, builtAt: Date): string {
  const body = items
    .map(
      (i) => `    <item>
      <title>${esc(i.title)}</title>
      <link>${esc(i.link)}</link>
      <guid isPermaLink="false">${esc(`${i.date}:${i.title}`)}</guid>
      <pubDate>${new Date(`${i.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${esc(i.description)}</description>
    </item>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>금리시계 — 연준·한국은행 금리와 사이클 구간 알림</title>
    <link>${esc(siteUrl)}/</link>
    <description>금리 결정, 금리시계 구간 변경, 역행 신호를 알려드려요. 투자 권유가 아닙니다.</description>
    <language>ko</language>
    <lastBuildDate>${builtAt.toUTCString()}</lastBuildDate>
${body}
  </channel>
</rss>
`;
}
