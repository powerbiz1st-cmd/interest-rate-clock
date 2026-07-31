import { NextResponse } from "next/server";
import { verifyAdminToken } from "@/lib/http/auth";
import { refreshRateClock } from "@/lib/rate-clock/refresh";

/**
 * SPEC.md 7절/11절: 내부 스케줄러 또는 관리자 토큰 인증된 요청으로만 FRED 재수집을 트리거한다.
 * 외부에서 무단 트리거해 FRED API 쿼터를 소진하지 못하도록 Bearer 토큰을 필수로 검사한다.
 */
export async function POST(request: Request) {
  if (!verifyAdminToken(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await refreshRateClock();
  return NextResponse.json(result, { status: result.success ? 200 : 502 });
}
