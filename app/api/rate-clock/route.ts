import { NextResponse } from "next/server";
import { getCachedRateClock } from "@/lib/redis/cache";
import { getClientId, isRateLimited } from "@/lib/http/rateLimit";

/** SPEC.md 7절: 최신 산출 결과를 Redis 캐시에서만 반환한다 (매 요청마다 FRED 호출하지 않음). */
export async function GET(request: Request) {
  if (isRateLimited(getClientId(request))) {
    return NextResponse.json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요." }, { status: 429 });
  }

  const cached = await getCachedRateClock();
  if (!cached) {
    return NextResponse.json(
      { error: "데이터가 아직 준비되지 않았습니다. /api/refresh가 먼저 실행되어야 합니다." },
      { status: 503 },
    );
  }

  return NextResponse.json(cached, {
    headers: { "Access-Control-Allow-Origin": "*" },
  });
}
