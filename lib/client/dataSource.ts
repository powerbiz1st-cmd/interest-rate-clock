/**
 * 데이터 주소. 평소에는 Next API(Redis 캐시)를 쓰고, GitHub Pages 같은 정적 배포
 * (NEXT_PUBLIC_STATIC_DATA=1)에서는 빌드 때 함께 넣은 JSON 스냅샷을 읽는다.
 */
export const STATIC_DATA = process.env.NEXT_PUBLIC_STATIC_DATA === "1";
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function dataUrl(apiPath: string): string {
  if (!STATIC_DATA) return apiPath;
  const [path, query = ""] = apiPath.split("?");
  const range = new URLSearchParams(query).get("range");
  if (path === "/api/rate-clock/history") return `${BASE}/data/history-${range ?? "cycle"}.json`;
  if (path === "/api/rate-clock/cycles") return `${BASE}/data/cycles.json`;
  if (path === "/api/rate-clock/korea") return `${BASE}/data/korea.json`;
  if (path === "/api/rate-clock/assets") return `${BASE}/data/assets.json`;
  if (path === "/api/rate-clock/indicators") return `${BASE}/data/indicators.json`;
  return `${BASE}/data/rate-clock.json`;
}

/** RSS 피드 주소 (정적 배포는 feed.xml 파일, 개발 서버는 API) */
export const FEED_URL = STATIC_DATA ? `${BASE}/feed.xml` : "/api/feed";
