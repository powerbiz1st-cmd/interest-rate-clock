import { timingSafeEqual } from "crypto";

/** SPEC.md 11절: /api/refresh는 REFRESH_ADMIN_TOKEN과 대조하는 Bearer 토큰 인증이 필수다. */
export function verifyAdminToken(request: Request): boolean {
  const expected = process.env.REFRESH_ADMIN_TOKEN;
  if (!expected) return false;

  const header = request.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer (.+)$/);
  if (!match) return false;

  const provided = match[1];
  const expectedBuf = Buffer.from(expected);
  const providedBuf = Buffer.from(provided);
  if (expectedBuf.length !== providedBuf.length) return false;

  return timingSafeEqual(expectedBuf, providedBuf);
}
