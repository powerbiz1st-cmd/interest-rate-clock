import { parseObservations } from "./series";
import type { FredObservationsResponse, RatePoint } from "./types";
import type { UsrecPoint } from "@/lib/rate-clock/types";

const FRED_BASE_URL = "https://api.stlouisfed.org/fred/series/observations";

export type FredSeriesId =
  | "DFF"
  | "DFEDTAR"
  | "DFEDTARU"
  | "DFEDTARL"
  | "USREC"
  | "CPILFESL"
  // 자산 성과 검증용
  | "TB3MS"
  | "DGS10"
  | "CSUSHPINSA"
  | "NASDAQCOM"
  // 보조 지표
  | "T10Y2Y"
  | "UNRATE"
  | "M2SL";

/**
 * SPEC.md 3.2절: FRED observations 엔드포인트를 호출해 파싱된 시계열을 반환한다.
 * API 키는 서버 사이드 환경변수(FRED_API_KEY)로만 읽으며, 클라이언트 번들에는 노출되지 않는다
 * (SPEC.md 11절 보안 요구사항).
 */
export async function fetchFredSeries(seriesId: FredSeriesId): Promise<RatePoint[]> {
  const apiKey = process.env.FRED_API_KEY;
  if (!apiKey) {
    throw new Error(
      "FRED_API_KEY가 설정되지 않았습니다. CLAUDE.md 2절을 참고해 발급 후 .env에 등록해주세요.",
    );
  }

  const url = new URL(FRED_BASE_URL);
  url.searchParams.set("series_id", seriesId);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("file_type", "json");

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`FRED API 요청 실패 (${seriesId}): ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as FredObservationsResponse;
  return parseObservations(data.observations);
}

export function fetchDFF(): Promise<RatePoint[]> {
  return fetchFredSeries("DFF");
}

/** 1982-09 ~ 2008-12 단일 목표금리 (단종 시리즈). 2008-12-16부터는 DFEDTARU/DFEDTARL로 대체됨. */
export function fetchDFEDTAR(): Promise<RatePoint[]> {
  return fetchFredSeries("DFEDTAR");
}

export function fetchDFEDTARU(): Promise<RatePoint[]> {
  return fetchFredSeries("DFEDTARU");
}

export function fetchDFEDTARL(): Promise<RatePoint[]> {
  return fetchFredSeries("DFEDTARL");
}

export function fetchCPILFESL(): Promise<RatePoint[]> {
  return fetchFredSeries("CPILFESL");
}

/** USREC은 월별 0/1 침체 지표이므로 RatePoint를 UsrecPoint(YYYY-MM, 0|1)로 변환한다. */
export async function fetchUSREC(): Promise<UsrecPoint[]> {
  const points = await fetchFredSeries("USREC");
  return points.map((p) => ({
    date: p.date.slice(0, 7),
    value: p.value === 1 ? 1 : 0,
  }));
}
