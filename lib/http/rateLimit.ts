/**
 * SPEC.md 11절: 공개 API에 IP 기준 요청 제한(예: 분당 60회) 적용.
 * 단일 서버(Docker Compose) 배포 전제이므로 프로세스 내 메모리 기반 고정 윈도우로 구현한다.
 */
const WINDOW_MS = 60_000;
// 기본 60회(SPEC). E2E 테스트처럼 한 IP에서 몰아서 요청할 때만 RATE_LIMIT_PER_MINUTE로 올린다.
const MAX_REQUESTS_PER_WINDOW = Number(process.env.RATE_LIMIT_PER_MINUTE) || 60;

const buckets = new Map<string, { count: number; windowStart: number }>();

export function isRateLimited(clientId: string, now: number = Date.now()): boolean {
  const bucket = buckets.get(clientId);

  if (!bucket || now - bucket.windowStart >= WINDOW_MS) {
    buckets.set(clientId, { count: 1, windowStart: now });
    return false;
  }

  bucket.count += 1;
  return bucket.count > MAX_REQUESTS_PER_WINDOW;
}

export function getClientId(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return "unknown";
}
