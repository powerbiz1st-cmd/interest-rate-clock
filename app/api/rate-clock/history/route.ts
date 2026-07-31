import { NextResponse } from "next/server";
import { getCachedHistory } from "@/lib/redis/cache";
import { getClientId, isRateLimited } from "@/lib/http/rateLimit";
import type { HistoryRange } from "@/lib/rate-clock/history";

const VALID_RANGES: HistoryRange[] = ["cycle", "10y", "all"];

/** SPEC.md 7절/5.3절: ?range=cycle|10y|all 차트용 시계열을 Redis 캐시에서 반환한다. */
export async function GET(request: Request) {
  if (isRateLimited(getClientId(request))) {
    return NextResponse.json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요." }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const rangeParam = searchParams.get("range") ?? "cycle";

  if (!VALID_RANGES.includes(rangeParam as HistoryRange)) {
    return NextResponse.json(
      { error: `range는 ${VALID_RANGES.join(", ")} 중 하나여야 합니다.` },
      { status: 400 },
    );
  }

  const cached = await getCachedHistory(rangeParam as HistoryRange);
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
