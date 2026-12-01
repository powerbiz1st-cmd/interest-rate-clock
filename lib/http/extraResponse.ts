import { NextResponse } from "next/server";
import { getCachedExtra, type ExtraKind } from "@/lib/redis/cache";
import { getClientId, isRateLimited } from "@/lib/http/rateLimit";

/** 갱신 때 계산해 둔 추가 결과를 Redis 캐시에서만 반환 */
export async function extraResponse(request: Request, kind: ExtraKind) {
  if (isRateLimited(getClientId(request))) {
    return NextResponse.json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요." }, { status: 429 });
  }
  const data = await getCachedExtra(kind);
  if (!data) {
    return NextResponse.json({ error: "데이터가 아직 준비되지 않았습니다. /api/refresh가 먼저 실행되어야 합니다." }, { status: 503 });
  }
  return NextResponse.json(data, { headers: { "Access-Control-Allow-Origin": "*" } });
}
