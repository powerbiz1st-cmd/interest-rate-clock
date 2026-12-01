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
  return `${BASE}/data/rate-clock.json`;
}
