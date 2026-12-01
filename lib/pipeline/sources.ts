import { fetchFredSeries, fetchUSREC, type FredSeriesId } from "@/lib/fred/client";
import { fetchWithRetry } from "@/lib/fred/retry";
import type { RatePoint } from "@/lib/fred/types";
import type { UsrecPoint } from "@/lib/rate-clock/types";
import type { BokChange } from "@/lib/korea/koreaClock";
import bokTable from "@/data/bok-base-rate.json";

/** 금리시계 계산에 쓰는 원자료 전부 */
export interface Sources {
  fred: Record<Exclude<FredSeriesId, "USREC">, RatePoint[]>;
  usrec: UsrecPoint[];
  bok: { changes: BokChange[]; source: "ecos" | "bok-table" };
}

const FRED_IDS: Exclude<FredSeriesId, "USREC">[] = [
  "DFF",
  "DFEDTAR",
  "DFEDTARU",
  "DFEDTARL",
  "CPILFESL",
  "TB3MS",
  "DGS10",
  "CSUSHPINSA",
  "NASDAQCOM",
  "T10Y2Y",
  "UNRATE",
  "M2SL",
];

/**
 * 한국은행 기준금리.
 * ECOS_API_KEY가 있으면 한국은행 ECOS 공식 API(722Y001 / 0101000 한국은행 기준금리, 일별)로 최신값을 받고,
 * 없거나 실패하면 저장소의 data/bok-base-rate.json (한국은행 "기준금리 추이" 표를 그대로 옮긴 것)을 쓴다.
 */
export async function fetchBokChanges(today: string): Promise<Sources["bok"]> {
  const key = process.env.ECOS_API_KEY;
  const fromFile = { changes: bokTable.changes as BokChange[], source: "bok-table" as const };
  if (!key) return fromFile;
  try {
    const end = today.replaceAll("-", "");
    const url = `https://ecos.bok.or.kr/api/StatisticSearch/${encodeURIComponent(key)}/json/kr/1/100000/722Y001/D/19990501/${end}/0101000`;
    const res = await fetchWithRetry(() => fetch(url).then((r) => r.json()));
    const rows: { TIME: string; DATA_VALUE: string }[] = res?.StatisticSearch?.row ?? [];
    if (rows.length === 0) throw new Error(`ECOS 응답에 데이터가 없습니다: ${JSON.stringify(res?.RESULT ?? res).slice(0, 200)}`);
    const changes: BokChange[] = [];
    for (const r of rows) {
      const date = `${r.TIME.slice(0, 4)}-${r.TIME.slice(4, 6)}-${r.TIME.slice(6, 8)}`;
      const rate = Number(r.DATA_VALUE);
      if (!Number.isFinite(rate)) continue;
      if (changes.length === 0 || changes[changes.length - 1].rate !== rate) changes.push({ date, rate });
    }
    return { changes, source: "ecos" };
  } catch (e) {
    console.warn(JSON.stringify({ level: "WARN", event: "ecos_fetch_failed", message: String(e) }));
    return fromFile;
  }
}

export async function fetchSources(today: string): Promise<Sources> {
  const fredEntries = await Promise.all(FRED_IDS.map(async (id) => [id, await fetchWithRetry(() => fetchFredSeries(id))] as const));
  const [usrec, bok] = await Promise.all([fetchWithRetry(() => fetchUSREC()), fetchBokChanges(today)]);
  return { fred: Object.fromEntries(fredEntries) as Sources["fred"], usrec, bok };
}
