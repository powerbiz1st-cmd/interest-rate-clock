import { NextResponse } from "next/server";
import { getCachedCycles } from "@/lib/redis/cache";
import { getClientId, isRateLimited } from "@/lib/http/rateLimit";

/** 1982년 이후 경기 사이클별 금리시계 기록 (갱신 시 계산해 Redis에 저장한 것만 반환). */
export async function GET(request: Request) {
  if (isRateLimited(getClientId(request))) {
    return NextResponse.json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요." }, { status: 429 });
  }
  const cycles = await getCachedCycles();
  if (!cycles) {
    return NextResponse.json(
      { error: "사이클 기록이 아직 준비되지 않았습니다. /api/refresh가 먼저 실행되어야 합니다." },
      { status: 503 },
    );
  }
  return NextResponse.json({ cycles }, { headers: { "Access-Control-Allow-Origin": "*" } });
}
